import { ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import type { HttpResponsePayload } from "../types/http";
import type { HistoryItem } from "../types/sidebar";
import type { Tab } from "../types/tab";

export function useHttpSender() {
  const history = ref<HistoryItem[]>([]);

  async function handleSend(activeTab: Tab) {
    if (!activeTab) return;

    activeTab.loading = true;
    activeTab.errorMsg = null;
    activeTab.response = null;

    const activeHeaders: Record<string, string> = {};
    activeTab.headerParams.forEach((h) => {
      if (h.enabled && h.key.trim()) {
        activeHeaders[h.key.trim()] = h.value;
      }
    });

    try {
      const res = await invoke<HttpResponsePayload>("send_request", {
        request: {
          url: activeTab.url,
          method: activeTab.method,
          headers: activeHeaders,
          body: ["POST", "PUT", "PATCH"].includes(activeTab.method)
            ? activeTab.reqBody
            : null,
        },
      });
      activeTab.response = res;

      // Adiciona ao histórico
      history.value.unshift({
        id: `hist-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        method: activeTab.method,
        url: activeTab.url,
        timestamp: Date.now(),
        status: res.status,
        duration: (res as any).duration_ms || 0,
      });
    } catch (err: any) {
      activeTab.errorMsg = String(err);
      history.value.unshift({
        id: `hist-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        method: activeTab.method,
        url: activeTab.url,
        timestamp: Date.now(),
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
