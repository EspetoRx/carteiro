// src/composables/useFlowFileHandler.ts
import { ref } from "vue";
import type { Flow } from "../types/flow";
import { pickTextFile } from "../utils/filePicker";
import {
  askFileAutoSave,
  performFileOperation,
  registerFileSession,
  rejectIfFileAlreadyOpen,
} from "./useFileSessions";

export function registerFlowFileSession(
  flow: Flow,
  path: string,
  autoSave: boolean,
  removeFromMemory?: () => boolean | void,
  workspaceId?: string,
) {
  registerFileSession({
    id: `flow:${path}`,
    path,
    kind: "flow",
    ownerId: flow.id,
    autoSave,
    entityId: flow.id,
    workspaceId,
    removeFromMemory,
    source: () => flow,
    serialize: () => JSON.stringify(flow, null, 2),
  });
}

export function useFlowFileHandler() {
  const fileInputRef = ref<HTMLInputElement | null>(null);

  async function exportFlowJson(flow: Flow) {
    try {
      const { save } = await import("@tauri-apps/plugin-dialog");
      const { writeTextFile } = await import("@tauri-apps/plugin-fs");
      const safeName = flow.name.toLowerCase().replace(/\s+/g, "-");

      const filePath = await save({
        defaultPath: `${safeName}.cflw`,
        filters: [{ name: "Carteiro Flow", extensions: ["cflw"] }],
      });
      if (filePath) {
        await performFileOperation(filePath, "writing", () =>
          writeTextFile(filePath, JSON.stringify(flow, null, 2)),
        );
      }
    } catch (err: any) {
      alert(`Failed to export flow: ${err?.message || String(err)}`);
    }
  }

  // Abre os formatos .cflw e .cflow e devolve o flow lido, ou null se cancelado/inválido.
  async function importFlowFile(): Promise<{
    flow: Flow;
    path: string;
    autoSave: boolean;
  } | null> {
    try {
      const picked = await pickTextFile(["cflw", "cflow"]);
      if (!picked) return null;
      if (rejectIfFileAlreadyOpen(picked.path)) return null;

      const imported = JSON.parse(picked.text);
      if (!imported.id || !imported.name || !Array.isArray(imported.steps)) {
        alert("Invalid Flow file format.");
        return null;
      }
      return {
        flow: imported as Flow,
        path: picked.path,
        autoSave: await askFileAutoSave(picked.path),
      };
    } catch (err: any) {
      alert(`Failed to import flow: ${err?.message || String(err)}`);
      return null;
    }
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
    importFlowFile,
    saveResultsJson,
    importFlowJson,
  };
}
