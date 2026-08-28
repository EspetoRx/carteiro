import { invoke } from "@tauri-apps/api/core";
import type { HttpResponsePayload } from "../types/http";
import type { Tab } from "../types/tab";
import { useHistory } from "./useHistory";
import { useEnvironments } from "./useEnvironments";

export function useHttpSender() {
  const { history, addHistoryItem } = useHistory();
  const { resolveVariables } = useEnvironments();

  async function handleSend(activeTab: Tab) {
    if (!activeTab) return;

    activeTab.loading = true;
    activeTab.errorMsg = null;
    activeTab.response = null;

    // Resolução das Variáveis de Ambiente
    const resolvedUrl = resolveVariables(activeTab.url);
    const resolvedBody = activeTab.reqBody
      ? resolveVariables(activeTab.reqBody)
      : null;

    const activeHeaders: Record<string, string> = {};
    activeTab.headerParams?.forEach((h) => {
      if (h.enabled && h.key.trim()) {
        const key = resolveVariables(h.key.trim());
        const val = resolveVariables(h.value);
        activeHeaders[key] = val;
      }
    });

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

    try {
      const res = await invoke<HttpResponsePayload>("send_request", {
        request: {
          url: resolvedUrl,
          method: activeTab.method,
          headers: activeHeaders,
          body: ["POST", "PUT", "PATCH"].includes(activeTab.method)
            ? resolvedBody
            : null,
        },
      });
      activeTab.response = res;

      addHistoryItem({
        id: `hist-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        method: activeTab.method,
        url: activeTab.url,
        timestamp: Date.now(),
        status: res.status,
        duration: res.elapsed_ms || (res as any).duration_ms || 0,
        ...requestSnapshot,
      });
    } catch (err: any) {
      activeTab.errorMsg = String(err);
      addHistoryItem({
        id: `hist-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        method: activeTab.method,
        url: activeTab.url,
        timestamp: Date.now(),
        ...requestSnapshot,
      });
    } finally {
      activeTab.loading = false;
    }
  }

  return {
    history,
    handleSend,
  };
}
