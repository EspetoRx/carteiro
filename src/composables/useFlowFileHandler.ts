// src/composables/useFlowFileHandler.ts
import { ref } from "vue";
import type { Flow } from "../types/flow";

export function useFlowFileHandler() {
  const fileInputRef = ref<HTMLInputElement | null>(null);

  function exportFlowJson(flow: Flow) {
    const dataStr =
      "data:text/json;charset=utf-8," +
      encodeURIComponent(JSON.stringify(flow, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute(
      "download",
      `${flow.name.toLowerCase().replace(/\s+/g, "-")}-flow.json`,
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  }

  function saveResultsJson(currentRun: any, flowName?: string) {
    if (!currentRun || !currentRun.results) return;
    const dataStr =
      "data:text/json;charset=utf-8," +
      encodeURIComponent(JSON.stringify(currentRun, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    const safeName = (flowName || "flow").toLowerCase().replace(/\s+/g, "-");
    downloadAnchor.setAttribute("download", `${safeName}-run-results.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  }

  // Função genérica de importação ou ponte para leitura de arquivo
  function importFlowJson(callback: (importedFlow: Flow) => void) {
    if (!fileInputRef.value) return;
    // Opcional: Se você prefere manipular direto no componente como já estava,
    // basta expor uma função auxiliar ou manter a lógica limpa aqui.
  }

  return {
    fileInputRef,
    exportFlowJson,
    saveResultsJson,
    importFlowJson,
  };
}
