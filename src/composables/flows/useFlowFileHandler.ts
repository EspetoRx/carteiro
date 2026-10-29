// src/composables/flows/useFlowFileHandler.ts
import { ref } from "vue";
import { useI18n } from "../../i18n";
import type { Flow, FlowRun } from "../../types/flows/flow";
import { pickTextFile } from "../../utils/files/filePicker";
import { save, writeTextFile } from "../../utils/files/fileSystem";
import {
  askFileAutoSave,
  performFileOperation,
  registerFileSession,
  rejectIfFileAlreadyOpen,
} from "../files/useFileSessions";
import { showAppAlert } from "../app/useAppAlerts";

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

function getErrorMessage(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    error.message
  ) {
    return String(error.message);
  }
  return String(error);
}

export function useFlowFileHandler() {
  const { t } = useI18n();
  const fileInputRef = ref<HTMLInputElement | null>(null);

  async function exportFlowJson(flow: Flow) {
    try {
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
    } catch (err) {
      showAppAlert(
        t("flow.alert.export", { error: getErrorMessage(err) }),
      );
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
        showAppAlert(t("flow.alert.invalidFormat"));
        return null;
      }
      return {
        flow: imported as Flow,
        path: picked.path,
        autoSave: await askFileAutoSave(picked.path),
      };
    } catch (err) {
      showAppAlert(
        t("flow.alert.import", { error: getErrorMessage(err) }),
      );
      return null;
    }
  }

  function saveResultsJson(currentRun: FlowRun | null, flowName?: string) {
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
