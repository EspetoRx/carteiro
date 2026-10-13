import { invoke } from "@tauri-apps/api/core";
import type { HttpResponsePayload } from "../types/http";
import type { Tab } from "../types/tab";
import { useHistory } from "./useHistory";
import { useEnvironments } from "./useEnvironments";
import {
  runPostRequestScript as executePostRequestScript,
  runPreRequestScript,
  runTests,
} from "./useTestRunner";
import { useCookieJar } from "./useCookieJar";
import { supportsRequestBody } from "../types/http";
import { useRequestSettings } from "../utils/requestSettings";

export function useHttpSender() {
  const { history, addHistoryItem } = useHistory();
  const { resolveVariables, getEnvironmentVariable, setEnvironmentVariable } =
    useEnvironments();
  const { addCookieHeader, captureResponseCookies } = useCookieJar();
  const { requestSettings } = useRequestSettings();

  function runPostRequestScript(activeTab: Tab) {
    if (!activeTab.response || !activeTab.postRequestScript.trim()) {
      activeTab.postRequestResult = null;
      return;
    }

    const ct = {
      env: {
        get: getEnvironmentVariable,
        set: setEnvironmentVariable,
      },
    };
    activeTab.postRequestResult = executePostRequestScript(
      activeTab.postRequestScript,
      activeTab.response,
      ct,
    );
  }

  async function handleSend(activeTab: Tab) {
    if (!activeTab) return;

    activeTab.loading = true;
    activeTab.errorMsg = null;
    activeTab.response = null;
    activeTab.postRequestResult = null;
    activeTab.progress = 0;
    activeTab.progressState = "loading";

    let progressTimer: number | undefined;
    progressTimer = window.setInterval(() => {
      activeTab.progress = Math.min(activeTab.progress + 12, 90);
    }, 140);

    const methodUpper = (activeTab.method || "GET").toUpperCase();

    const ct = {
      env: {
        get: getEnvironmentVariable,
        set: setEnvironmentVariable,
      },
    };

    if (activeTab.preRequestScript.trim()) {
      const scriptError = runPreRequestScript(activeTab.preRequestScript, ct);
      if (scriptError) {
        activeTab.errorMsg = `Pre-request script failed: ${scriptError}`;
        activeTab.progress = 100;
        activeTab.progressState = "error";
        activeTab.loading = false;
        window.clearInterval(progressTimer);
        return;
      }
    }

    // 1. Resolução das Variáveis de Ambiente na URL
    let resolvedUrl = resolveVariables(activeTab.url || "").trim();

    // 2. Resolução das Variáveis no Body (Suporta String, Objeto ou Array)
    let resolvedBody: any = null;
    if (activeTab.reqBody !== null && activeTab.reqBody !== undefined) {
      resolvedBody = resolveVariables(activeTab.reqBody);
    }

    // 3. Resolução das Variáveis nos Headers
    const activeHeaders: Record<string, string> = {};
    activeTab.headerParams?.forEach((h) => {
      if (h.enabled && !h.managedByTransport && h.key && h.key.trim()) {
        const key = resolveVariables(h.key.trim());
        const val = resolveVariables(h.value || "");
        activeHeaders[key] = val;
      }
    });

    // 4. Resolução das Variáveis nas Configurações de Autenticação (Auth)
    if (activeTab.auth) {
      const auth = activeTab.auth as any;

      if (auth.type === "bearer" && auth.bearerToken) {
        const token = resolveVariables(auth.bearerToken);
        activeHeaders["Authorization"] = `Bearer ${token}`;
      } else if (auth.type === "jwtBearer" && auth.jwtToken) {
        const token = resolveVariables(auth.jwtToken);
        activeHeaders["Authorization"] = `Bearer ${token}`;
      } else if (auth.type === "basic") {
        const rawUser = auth.basicUsername ?? auth.username ?? "";
        const rawPass = auth.basicPassword ?? auth.password ?? "";

        if (rawUser || rawPass) {
          const user = resolveVariables(rawUser);
          const pass = resolveVariables(rawPass);
          const credentials = btoa(`${user}:${pass}`);
          activeHeaders["Authorization"] = `Basic ${credentials}`;
        }
      } else if (auth.type === "apiKey") {
        const rawKey = auth.apiKeyKey ?? auth.key ?? "";
        const rawValue = auth.apiKeyValue ?? auth.value ?? "";
        const addTo = auth.apiKeyAddTo ?? auth.addTo ?? "header";

        if (rawKey && rawValue) {
          const key = resolveVariables(rawKey);
          const val = resolveVariables(rawValue);

          if (addTo === "query" || addTo === "queryParams") {
            const separator = resolvedUrl.includes("?") ? "&" : "?";
            resolvedUrl += `${separator}${encodeURIComponent(key)}=${encodeURIComponent(val)}`;
          } else {
            activeHeaders[key] = val;
          }
        }
      } else if (auth.type === "oauth2" && auth.oauth2Token) {
        const token = resolveVariables(auth.oauth2Token);
        activeHeaders["Authorization"] = `Bearer ${token}`;
      }
    }

    // 5. Resolução e inclusão dos Query Parameters habilitados
    if (activeTab.queryParams && activeTab.queryParams.length > 0) {
      const queryParts = activeTab.queryParams
        .filter((q) => q.enabled && q.key && q.key.trim())
        .map((q) => {
          const k = encodeURIComponent(resolveVariables(q.key.trim()));
          const v = encodeURIComponent(resolveVariables(q.value || ""));
          return `${k}=${v}`;
        });

      if (queryParts.length > 0) {
        const separator = resolvedUrl.includes("?") ? "&" : "?";
        resolvedUrl += `${separator}${queryParts.join("&")}`;
      }
    }

    addCookieHeader(resolvedUrl, activeHeaders);

    const requestSnapshot = {
      reqBody: activeTab.reqBody || "",
      queryParams: activeTab.queryParams
        ? JSON.parse(JSON.stringify(activeTab.queryParams))
        : [],
      headerParams: activeTab.headerParams
        ? JSON.parse(JSON.stringify(activeTab.headerParams))
        : [],
      auth: activeTab.auth
        ? JSON.parse(JSON.stringify(activeTab.auth))
        : { type: "none" },
    };

    // Determina se o método HTTP suporta/permite envio de corpo
    const supportsBody = supportsRequestBody(methodUpper);

    try {
      const res = await invoke<HttpResponsePayload>("send_request", {
        request: {
          url: resolvedUrl,
          method: methodUpper,
          headers: activeHeaders,
          body: supportsBody ? resolvedBody : null,
          auth:
            activeTab.auth?.type === "digest"
              ? {
                  username: resolveVariables(
                    activeTab.auth.digestUsername || "",
                  ),
                  password: resolveVariables(
                    activeTab.auth.digestPassword || "",
                  ),
                }
              : null,
          settings: { ...requestSettings.value },
        },
      });
      captureResponseCookies(res.headers, res.set_cookies, resolvedUrl);
      activeTab.response = res;
      activeTab.progress = 100;
      activeTab.progressState = "success";
      runPostRequestScript(activeTab);
      activeTab.testResult = activeTab.testScript.trim()
        ? runTests(activeTab.testScript, res, ct)
        : null;

      addHistoryItem({
        id: `hist-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        method: activeTab.method,
        url: activeTab.url,
        title: activeTab.name || activeTab.url || "Untitled tab",
        timestamp: Date.now(),
        status: res.status,
        duration: res.elapsed_ms || (res as any).duration_ms || 0,
        ...requestSnapshot,
      });
    } catch (err: any) {
      activeTab.errorMsg = String(err);
      activeTab.progress = 100;
      activeTab.progressState = "error";
      addHistoryItem({
        id: `hist-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        method: activeTab.method,
        url: activeTab.url,
        title: activeTab.name || activeTab.url || "Untitled tab",
        timestamp: Date.now(),
        ...requestSnapshot,
      });
    } finally {
      activeTab.loading = false;
      if (progressTimer) {
        window.clearInterval(progressTimer);
      }
      if (activeTab.progress === 100) {
        window.setTimeout(() => {
          activeTab.progress = 0;
          activeTab.progressState = "idle";
        }, 900);
      }
    }
  }

  return {
    history,
    handleSend,
    runPostRequestScript,
  };
}
