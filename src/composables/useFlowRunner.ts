/* src/composables/useFlowRunner.ts */
import { computed, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import type { HttpResponsePayload } from "../types/http";
import type { Flow, FlowRun, FlowStep } from "../types/flow";
import type { SavedRequest, Workspace } from "../types/sidebar";
import { useEnvironments } from "./useEnvironments";
import { useHistory } from "./useHistory";
import { applyAuth } from "../utils/requestAuth";
import { useCookieJar } from "./useCookieJar";
import { supportsRequestBody } from "../types/http";
import { useRequestSettings } from "../utils/requestSettings";
import {
  runPostRequestScript,
  runPreRequestScript,
  runTests,
  type TestContext,
} from "./useTestRunner";

// 1. Variáveis globais (fora da função) para garantir instância única em toda a aplicação
const activeRun = ref<FlowRun | null>(null);
const isPaused = ref(false);
const isStopped = ref(false);
let continueRun: (() => void) | undefined;

const isRunning = computed(
  () =>
    activeRun.value?.status === "running" ||
    activeRun.value?.status === "paused",
);

function wait(milliseconds: number) {
  return new Promise<void>((resolve) =>
    window.setTimeout(resolve, milliseconds),
  );
}

export function useFlowRunner() {
  const { addHistoryItem } = useHistory();
  const { resolveVariables, getEnvironmentVariable, setEnvironmentVariable } =
    useEnvironments();
  const { addCookieHeader, captureResponseCookies } = useCookieJar();
  const { requestSettings } = useRequestSettings();

  const ct: TestContext = {
    env: { get: getEnvironmentVariable, set: setEnvironmentVariable },
  };

  async function waitForResume() {
    while (isPaused.value && !isStopped.value) {
      await new Promise<void>((resolve) => {
        continueRun = resolve;
      });
    }
  }

  async function waitForDelay(milliseconds: number) {
    let remaining = milliseconds;
    while (remaining > 0 && !isStopped.value) {
      await waitForResume();
      if (isStopped.value) return;

      const interval = Math.min(remaining, 100);
      await wait(interval);
      remaining -= interval;
    }
  }

  async function sendRequest(
    request: SavedRequest,
  ): Promise<HttpResponsePayload> {
    let url = resolveVariables(request.url || "").trim();
    const headers: Record<string, string> = {};
    (request.headerParams || []).forEach((header) => {
      if (header.enabled && !header.managedByTransport && header.key.trim()) {
        headers[resolveVariables(header.key.trim())] = resolveVariables(
          header.value || "",
        );
      }
    });

    const authResult = applyAuth(
      request.auth,
      (value) => resolveVariables(value),
      url,
      headers,
    );
    url = authResult.url;

    const queryParts = (request.queryParams || [])
      .filter((param) => param.enabled && param.key.trim())
      .map(
        (param) =>
          `${encodeURIComponent(resolveVariables(param.key.trim()))}=${encodeURIComponent(resolveVariables(param.value || ""))}`,
      );
    if (queryParts.length)
      url += `${url.includes("?") ? "&" : "?"}${queryParts.join("&")}`;

    const method = request.method.toUpperCase();
    addCookieHeader(url, headers);
    const response = await invoke<HttpResponsePayload>("send_request", {
      request: {
        url,
        method,
        headers,
        body: supportsRequestBody(method)
          ? resolveVariables(request.reqBody || "")
          : null,
        auth: authResult.digest,
        settings: { ...requestSettings.value },
      },
    });
    captureResponseCookies(response.headers, response.set_cookies, url);
    return response;
  }

  async function runStep(step: FlowStep, workspace: Workspace, flow: Flow) {
    const request = workspace.requests.find(
      (item) => item.id === step.requestId,
    );
    const startedAt = performance.now();
    if (!request) {
      return {
        stepId: step.id,
        requestId: step.requestId,
        error: "Collection request no longer exists.",
        durationMs: 0,
      };
    }

    const testScript = step.testScript.trim()
      ? step.testScript
      : request.testScript || "";
    const postRequestScript = step.postRequestScript?.trim()
      ? step.postRequestScript
      : request.postRequestScript || "";

    const preError = step.preRequestScript.trim()
      ? runPreRequestScript(step.preRequestScript, ct)
      : undefined;
    if (preError) {
      return {
        stepId: step.id,
        requestId: step.requestId,
        error: `Pre-request script failed: ${preError}`,
        durationMs: performance.now() - startedAt,
      };
    }

    try {
      const response = await sendRequest(request);
      addHistoryItem({
        id: `hist-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        method: request.method,
        url: request.url,
        title: request.name || request.url || "Untitled request",
        flowId: flow.id,
        flowName: flow.name,
        timestamp: Date.now(),
        status: response.status,
        duration: response.elapsed_ms,
        reqBody: request.reqBody || "",
        queryParams: JSON.parse(JSON.stringify(request.queryParams || [])),
        headerParams: JSON.parse(JSON.stringify(request.headerParams || [])),
        auth: request.auth
          ? JSON.parse(JSON.stringify(request.auth))
          : { type: "none" },
      });
      return {
        stepId: step.id,
        requestId: step.requestId,
        response,
        postRequestResult: postRequestScript.trim()
          ? runPostRequestScript(postRequestScript, response, ct)
          : undefined,
        testResult: testScript.trim()
          ? runTests(testScript, response, ct)
          : undefined,
        durationMs: performance.now() - startedAt,
      };
    } catch (error) {
      addHistoryItem({
        id: `hist-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        method: request.method,
        url: request.url,
        title: request.name || request.url || "Untitled request",
        flowId: flow.id,
        flowName: flow.name,
        timestamp: Date.now(),
        reqBody: request.reqBody || "",
        queryParams: JSON.parse(JSON.stringify(request.queryParams || [])),
        headerParams: JSON.parse(JSON.stringify(request.headerParams || [])),
        auth: request.auth
          ? JSON.parse(JSON.stringify(request.auth))
          : { type: "none" },
      });
      return {
        stepId: step.id,
        requestId: step.requestId,
        error: String(error),
        durationMs: performance.now() - startedAt,
      };
    }
  }

  async function runFlow(flow: Flow, workspace: Workspace) {
    activeRun.value = {
      flowId: flow.id,
      runId: `flow-run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      status: "running",
      results: [],
    };
    flow.lastRun = activeRun.value;
    isPaused.value = false;
    isStopped.value = false;

    for (let stepIndex = 0; stepIndex < flow.steps.length; stepIndex++) {
      if (isStopped.value) break;
      await waitForResume();
      if (isStopped.value) break;

      const step = flow.steps[stepIndex];
      activeRun.value.currentStepId = step.id;

      const configuredRepeat = Number(step.repeat);
      const repeatCount = Number.isFinite(configuredRepeat)
        ? Math.max(1, Math.floor(configuredRepeat))
        : 1;
      const configuredDelay = Number(step.delayMs);
      const delayMs = Number.isFinite(configuredDelay)
        ? Math.max(0, configuredDelay)
        : 0;

      for (let r = 0; r < repeatCount; r++) {
        if (isStopped.value) break;
        await waitForResume();
        if (isStopped.value) break;

        if (delayMs > 0) {
          await waitForDelay(delayMs);
        }
        if (isStopped.value) break;

        activeRun.value.results.push(await runStep(step, workspace, flow));
        flow.lastRun = { ...activeRun.value };

        const isLastStep = stepIndex === flow.steps.length - 1;
        const isLastRepeat = r === repeatCount - 1;

        if (flow.globalDelayMs > 0 && !(isLastStep && isLastRepeat)) {
          await waitForDelay(flow.globalDelayMs);
        }
      }
    }

    if (activeRun.value) {
      activeRun.value.currentStepId = undefined;
      activeRun.value.status = isStopped.value ? "stopped" : "completed";
      flow.lastRun = { ...activeRun.value };
    }
  }

  function pauseOrResume() {
    if (!activeRun.value || !isRunning.value) return;
    isPaused.value = !isPaused.value;
    activeRun.value.status = isPaused.value ? "paused" : "running";
    if (!isPaused.value) continueRun?.();
  }

  function stop() {
    isStopped.value = true;
    isPaused.value = false;
    continueRun?.();
  }

  function setRun(run: FlowRun | null) {
    activeRun.value = run;
  }

  return {
    activeRun,
    isRunning,
    runFlow,
    pauseOrResume,
    stop,
    setRun,
  };
}
