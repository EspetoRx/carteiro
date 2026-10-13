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

  function buildHttpResponse(
    status: number,
    statusText: string,
    body: string,
    headers: Record<string, string>,
    elapsedMs: number,
    setCookies?: string[],
  ): HttpResponsePayload {
    return {
      status,
      status_text: statusText,
      elapsed_ms: elapsedMs,
      headers,
      set_cookies: setCookies,
      body,
      body_base64: null,
      is_binary: false,
      body_size: new Blob([body]).size,
    };
  }

  function parseJsonConfig(
    value: string | undefined,
    fallback: unknown,
  ): Record<string, unknown> | unknown[] | unknown {
    if (!value || !value.trim()) return fallback;
    try {
      return JSON.parse(resolveVariables(value));
    } catch {
      return fallback;
    }
  }

  async function sendHttpRequest(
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

    const method = (request.method || "GET").toUpperCase();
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

  async function sendGraphqlRequest(
    request: SavedRequest,
  ): Promise<HttpResponsePayload> {
    const targetUrl = resolveVariables(request.url || "").trim();
    const config = request.protocolConfig || {};
    const parsedVariables = parseJsonConfig(config.variables, {}) as Record<string, unknown>;
    const rawHeaders = parseJsonConfig(config.headers, {
      "Content-Type": "application/json",
      Accept: "application/json",
    }) as Record<string, string>;
    const payload = JSON.stringify({
      query: resolveVariables(String(config.query ?? request.reqBody ?? "")),
      variables: parsedVariables,
    });

    const startedAt = performance.now();
    const response = await fetch(targetUrl, {
      method: "POST",
      headers: {
        ...rawHeaders,
      },
      body: payload,
    });

    const text = await response.text();
    const headers: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      headers[key] = value;
    });

    return buildHttpResponse(
      response.status,
      response.statusText,
      text,
      headers,
      Math.max(0, Math.round(performance.now() - startedAt)),
      response.headers.get("set-cookie")
        ? [response.headers.get("set-cookie") as string]
        : undefined,
    );
  }

  async function sendGrpcRequest(
    request: SavedRequest,
  ): Promise<HttpResponsePayload> {
    const config = request.protocolConfig || {};
    const serviceMethod = String(
      config.serviceMethod ||
        (config.service && config.method
          ? `${config.service}/${config.method}`
          : "grpc.health.v1.Health/Check"),
    )
      .trim()
      .replace(/^\/+/, "");
    const metadata: Record<string, string> = {};
    const configuredMetadata = Array.isArray(config.metadata)
      ? config.metadata
      : request.headerParams || [];
    configuredMetadata.forEach(
      (item: { enabled?: boolean; key?: string; value?: string }) => {
        if (item.enabled !== false && item.key?.trim()) {
          metadata[resolveVariables(item.key.trim())] = resolveVariables(
            item.value || "",
          );
        }
      },
    );

    return await invoke<HttpResponsePayload>("send_grpc_request", {
      request: {
        url: resolveVariables(request.url || "").trim(),
        serviceMethod,
        protoDefinition: resolveVariables(String(config.protoDefinition || "")),
        requestMessage: resolveVariables(
          String(config.requestMessage ?? request.reqBody ?? "{}"),
        ),
        metadata,
        verifySslCertificate: requestSettings.value.verifySslCertificate,
        caCertificates: [],
        timeoutMs: requestSettings.value.requestTimeoutMs,
      },
    });
  }

  async function sendWebSocketRequest(
    request: SavedRequest,
  ): Promise<HttpResponsePayload> {
    const targetUrl = resolveVariables(request.url || "").trim();
    if (!targetUrl) {
      throw new Error("WebSocket URL is required.");
    }

    const textPayload = resolveVariables(
      request.protocolConfig?.message ?? request.reqBody ?? "",
    );
    const startedAt = performance.now();

    const responseBody = await new Promise<string>((resolve, reject) => {
      const socket = new WebSocket(targetUrl);
      let receivedMessage = false;
      const timeout = window.setTimeout(() => {
        socket.close();
        reject(new Error("WebSocket request timed out."));
      }, 5000);

      socket.onopen = () => {
        try {
          if (textPayload.trim()) {
            socket.send(textPayload);
          }
        } catch (error) {
          window.clearTimeout(timeout);
          socket.close();
          reject(error);
        }
      };

      socket.onmessage = (event) => {
        receivedMessage = true;
        window.clearTimeout(timeout);
        socket.close();
        resolve(
          typeof event.data === "string"
            ? event.data
            : "Binary WebSocket response received.",
        );
      };

      socket.onerror = () => {
        window.clearTimeout(timeout);
        socket.close();
        reject(new Error("WebSocket connection failed."));
      };

      socket.onclose = () => {
        window.clearTimeout(timeout);
        if (!receivedMessage) resolve("Connected successfully.");
      };
    });

    return buildHttpResponse(
      101,
      "Switching Protocols",
      responseBody,
      { "Content-Type": "text/plain" },
      Math.max(0, Math.round(performance.now() - startedAt)),
    );
  }

  async function sendSocketIoRequest(
    request: SavedRequest,
  ): Promise<HttpResponsePayload> {
    const rawTarget = resolveVariables(request.url || "").trim();
    if (!rawTarget) {
      throw new Error("Socket.IO URL is required.");
    }

    let targetUrl = rawTarget;
    if (targetUrl.startsWith("http://")) {
      targetUrl = targetUrl.replace("http://", "ws://");
    } else if (targetUrl.startsWith("https://")) {
      targetUrl = targetUrl.replace("https://", "wss://");
    }
    if (!targetUrl.includes("/socket.io/")) {
      const delimiter = targetUrl.includes("?") ? "&" : "?";
      targetUrl = `${targetUrl.replace(/\/$/, "")}/socket.io/${delimiter}EIO=4&transport=websocket`;
    }

    const eventName = String(request.protocolConfig?.event || "message").trim();
    const message = resolveVariables(
      request.protocolConfig?.message ?? request.reqBody ?? "Hello from Carteiro!",
    );
    let acknowledgedMessage = "Connected successfully.";
    let responseStatus = 101;
    const startedAt = performance.now();

    await new Promise<void>((resolve, reject) => {
      const socket = new WebSocket(targetUrl);
      const timeout = window.setTimeout(() => {
        socket.close();
        reject(new Error("Socket.IO request timed out."));
      }, 8000);

      socket.onopen = () => {
        try {
          socket.send("40");
        } catch (error) {
          window.clearTimeout(timeout);
          reject(error);
        }
      };

      socket.onmessage = (event) => {
        const raw = typeof event.data === "string" ? event.data : "";
        if (raw === "2") {
          socket.send("3");
          return;
        }
        if (raw.startsWith("40")) {
          try {
            const packet = `42${JSON.stringify([eventName, JSON.parse(message) || message])}`;
            socket.send(packet);
            acknowledgedMessage = message;
          } catch {
            const fallbackPacket = `42${JSON.stringify([eventName, message])}`;
            socket.send(fallbackPacket);
            acknowledgedMessage = message;
          }
          return;
        }
        if (raw.startsWith("42")) {
          try {
            const parsed = JSON.parse(raw.substring(2));
            const payload = typeof parsed[1] === "object"
              ? JSON.stringify(parsed[1], null, 2)
              : String(parsed[1]);
            acknowledgedMessage = payload;
          } catch {
            acknowledgedMessage = raw;
          }
        }
        if (raw.startsWith("44")) {
          responseStatus = 401;
          try {
            const parsed = JSON.parse(raw.substring(2));
            acknowledgedMessage =
              typeof parsed[1] === "object"
                ? JSON.stringify(parsed[1], null, 2)
                : String(parsed[1] || "Socket.IO server rejected the event.");
          } catch {
            acknowledgedMessage = raw;
          }
        }
        window.clearTimeout(timeout);
        socket.close();
        resolve();
      };

      socket.onerror = () => {
        window.clearTimeout(timeout);
        socket.close();
        reject(new Error("Socket.IO connection failed."));
      };
    });

    return buildHttpResponse(
      responseStatus,
      responseStatus === 101 ? "Switching Protocols" : "Unauthorized",
      acknowledgedMessage,
      { "Content-Type": "text/plain" },
      Math.max(0, Math.round(performance.now() - startedAt)),
    );
  }

  async function sendEventStreamRequest(
    request: SavedRequest,
  ): Promise<HttpResponsePayload> {
    const targetUrl = resolveVariables(request.url || "").trim();
    if (!targetUrl) {
      throw new Error("EventStream URL is required.");
    }

    const startedAt = performance.now();
    return await new Promise<HttpResponsePayload>((resolve, reject) => {
      const eventSource = new EventSource(targetUrl);
      const timeout = window.setTimeout(() => {
        eventSource.close();
        reject(new Error("EventStream request timed out."));
      }, 10000);

      eventSource.onmessage = (event) => {
        window.clearTimeout(timeout);
        eventSource.close();
        resolve(
          buildHttpResponse(
            200,
            "OK",
            String(event.data),
            { "Content-Type": "text/event-stream" },
            Math.max(0, Math.round(performance.now() - startedAt)),
          ),
        );
      };

      eventSource.onerror = () => {
        window.clearTimeout(timeout);
        eventSource.close();
        reject(new Error("EventStream connection failed."));
      };
    });
  }

  async function sendMqttRequest(
    request: SavedRequest,
  ): Promise<HttpResponsePayload> {
    const targetUrl = resolveVariables(request.url || "").trim();
    if (!targetUrl) {
      throw new Error("MQTT broker URL is required.");
    }

    const topic = String(request.protocolConfig?.topic || "carteiro/test/topic").trim();
    const payload = resolveVariables(
      request.protocolConfig?.payload ?? request.reqBody ?? '{"status":"online"}',
    );
    const startedAt = performance.now();

    function buildMqttConnectPacket(clientId: string): Uint8Array {
      const protocolName = new TextEncoder().encode("MQTT");
      const clientBytes = new TextEncoder().encode(clientId);
      const varHeaderLen = 10;
      const payloadLen = 2 + clientBytes.length;
      const remLen = varHeaderLen + payloadLen;
      const packet = new Uint8Array(2 + remLen);

      packet[0] = 0x10;
      packet[1] = remLen;

      let idx = 2;
      packet[idx++] = 0x00;
      packet[idx++] = 0x04;
      packet.set(protocolName, idx);
      idx += 4;
      packet[idx++] = 0x04;
      packet[idx++] = 0x02;
      packet[idx++] = 0x00;
      packet[idx++] = 0x3c;
      packet[idx++] = (clientBytes.length >> 8) & 0xff;
      packet[idx++] = clientBytes.length & 0xff;
      packet.set(clientBytes, idx);

      return packet;
    }

    await new Promise<void>((resolve, reject) => {
      const socket = new WebSocket(targetUrl, ["mqtt"]);
      socket.binaryType = "arraybuffer";
      const timeout = window.setTimeout(() => {
        socket.close();
        reject(new Error("MQTT request timed out."));
      }, 8000);

      socket.onopen = () => {
        const clientId = `carteiro_${Math.random().toString(36).substring(2, 8)}`;
        socket.send(buildMqttConnectPacket(clientId));
      };

      socket.onmessage = (event) => {
        const data = new Uint8Array(event.data as ArrayBuffer);
        if ((data[0] >> 4) === 2) {
          const topicBytes = new TextEncoder().encode(topic);
          const payloadBytes = new TextEncoder().encode(payload);
          const remLen = 2 + topicBytes.length + payloadBytes.length;
          const frame = new Uint8Array(2 + remLen);
          frame[0] = 0x30;
          frame[1] = remLen;
          frame[2] = (topicBytes.length >> 8) & 0xff;
          frame[3] = topicBytes.length & 0xff;
          frame.set(topicBytes, 4);
          frame.set(payloadBytes, 4 + topicBytes.length);
          socket.send(frame);
          window.clearTimeout(timeout);
          socket.close();
          resolve();
        }
      };

      socket.onerror = () => {
        window.clearTimeout(timeout);
        socket.close();
        reject(new Error("MQTT connection failed."));
      };
    });

    return buildHttpResponse(
      200,
      "OK",
      JSON.stringify({ topic, payload }, null, 2),
      { "Content-Type": "application/json" },
      Math.max(0, Math.round(performance.now() - startedAt)),
    );
  }

  async function sendRequest(
    request: SavedRequest,
  ): Promise<HttpResponsePayload> {
    const protocol = (request.protocol || "http").toLowerCase();

    switch (protocol) {
      case "graphql":
        return await sendGraphqlRequest(request);
      case "grpc":
        return await sendGrpcRequest(request);
      case "websocket":
        return await sendWebSocketRequest(request);
      case "socketio":
        return await sendSocketIoRequest(request);
      case "mqtt":
        return await sendMqttRequest(request);
      case "eventstream":
        return await sendEventStreamRequest(request);
      default:
        return await sendHttpRequest(request);
    }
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
        protocol: request.protocol,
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
        protocol: request.protocol,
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
