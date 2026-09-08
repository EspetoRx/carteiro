import { computed, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import type { HttpResponsePayload } from "../types/http";
import type { Flow, FlowRun, FlowStep } from "../types/flow";
import type { SavedRequest, Workspace } from "../types/sidebar";
import { useEnvironments } from "./useEnvironments";
import {
  runPreRequestScript,
  runTests,
  type TestContext,
} from "./useTestRunner";

function wait(milliseconds: number) {
  return new Promise<void>((resolve) =>
    window.setTimeout(resolve, milliseconds),
  );
}

export function useFlowRunner() {
  const { resolveVariables, getEnvironmentVariable, setEnvironmentVariable } =
    useEnvironments();
  const activeRun = ref<FlowRun | null>(null);
  const isPaused = ref(false);
  const isStopped = ref(false);
  let continueRun: (() => void) | undefined;

  const isRunning = computed(
    () =>
      activeRun.value?.status === "running" ||
      activeRun.value?.status === "paused",
  );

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
      if (header.enabled && header.key.trim()) {
        headers[resolveVariables(header.key.trim())] = resolveVariables(
          header.value || "",
        );
      }
    });

    const auth = request.auth || { type: "none" };
    if (auth.type === "bearer" && auth.bearerToken) {
      headers.Authorization = `Bearer ${resolveVariables(auth.bearerToken)}`;
    } else if (auth.type === "basic") {
      const username = resolveVariables(auth.basicUsername || "");
      const password = resolveVariables(auth.basicPassword || "");
      headers.Authorization = `Basic ${btoa(`${username}:${password}`)}`;
    } else if (auth.type === "apiKey" && auth.apiKeyKey && auth.apiKeyValue) {
      const key = resolveVariables(auth.apiKeyKey);
      const value = resolveVariables(auth.apiKeyValue);
      if (auth.apiKeyAddTo === "query") {
        url += `${url.includes("?") ? "&" : "?"}${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
      } else {
        headers[key] = value;
      }
    }

    const queryParts = (request.queryParams || [])
      .filter((param) => param.enabled && param.key.trim())
      .map(
        (param) =>
          `${encodeURIComponent(resolveVariables(param.key.trim()))}=${encodeURIComponent(resolveVariables(param.value || ""))}`,
      );
    if (queryParts.length)
      url += `${url.includes("?") ? "&" : "?"}${queryParts.join("&")}`;

    const method = request.method.toUpperCase();
    return invoke<HttpResponsePayload>("send_request", {
      request: {
        url,
        method,
        headers,
        body: ["POST", "PUT", "PATCH", "DELETE"].includes(method)
          ? resolveVariables(request.reqBody || "")
          : null,
        auth: null,
      },
    });
  }

  async function runStep(step: FlowStep, workspace: Workspace) {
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
      return {
        stepId: step.id,
        requestId: step.requestId,
        response,
        testResult: step.testScript.trim()
          ? runTests(step.testScript, response, ct)
          : undefined,
        durationMs: performance.now() - startedAt,
      };
    } catch (error) {
      return {
        stepId: step.id,
        requestId: step.requestId,
        error: String(error),
        durationMs: performance.now() - startedAt,
      };
    }
  }

  async function runFlow(flow: Flow, workspace: Workspace) {
    activeRun.value = { flowId: flow.id, status: "running", results: [] };
    isPaused.value = false;
    isStopped.value = false;

    for (let stepIndex = 0; stepIndex < flow.steps.length; stepIndex++) {
      if (isStopped.value) break;
      await waitForResume();
      if (isStopped.value) break;

      const step = flow.steps[stepIndex];
      activeRun.value.currentStepId = step.id;

      // Lê a quantidade de repetições configuradas para este passo específico (padrão: 1)
      const repeatCount = Math.max(1, Number((step as any).repeat) || 1);

      for (let r = 0; r < repeatCount; r++) {
        if (isStopped.value) break;
        await waitForResume();
        if (isStopped.value) break;

        // Se houver delay pré-passo, aplica em cada repetição
        if (step.delayMs > 0) {
          await waitForDelay(step.delayMs);
        }
        if (isStopped.value) break;

        // Executa a chamada do passo
        activeRun.value.results.push(await runStep(step, workspace));

        // Delay global opcional entre chamadas/passos (exceto no último repeat do último step)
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
