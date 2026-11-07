import { computed, ref, type Ref } from "vue";
import { useExternalImportReport } from "../files/useExternalImportReport";
import { useI18n } from "../../i18n";
import type { Flow } from "../../types/flows/flow";
import type { Workspace } from "../../types/workspaces/workspace";
import type { Tab } from "../../types/app/tab";
import { unregisterFileSessionsByOwner } from "../files/useFileSessions";
import { parseExternalFiles } from "../../utils/files/external-import";
import { bundleToFlows } from "../../utils/files/external-import/convert";
import { pickExternalFiles } from "../../utils/files/external-import/pick";
import { showAppAlert } from "../app/useAppAlerts";
import {
  registerFlowFileSession,
  useFlowFileHandler,
} from "./useFlowFileHandler";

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

function isAbortError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AbortError"
  );
}

// Ações de flow acionadas pelo header e pelo menu nativo, fora do painel lateral.
export function useFlowActions(options: {
  workspaces: Ref<Workspace[]>;
  activeWorkspaceId: Ref<string>;
  tabs: Ref<Tab[]>;
  openFlow: (flowId: string) => void;
  closeTab: (tabId: string) => void;
}) {
  const { workspaces, activeWorkspaceId, tabs, openFlow, closeTab } = options;
  const { t } = useI18n();
  const { reportImportWarnings } = useExternalImportReport();
  const { exportFlowJson, importFlowFile } = useFlowFileHandler();

  const flowToDelete = ref<Flow | null>(null);

  const workspace = computed(
    () =>
      workspaces.value.find((w) => w.id === activeWorkspaceId.value),
  );
  const flows = computed<Flow[]>(() => workspace.value?.flows || []);

  function createFlow() {
    if (!workspace.value) return;
    const flow: Flow = {
      id: `flow-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
      name: `New Flow ${flows.value.length + 1}`,
      globalDelayMs: 0,
      steps: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    workspace.value.flows = [...flows.value, flow];
    openFlow(flow.id);
  }

  async function importFlow() {
    const importedFile = await importFlowFile();
    if (!importedFile || !workspace.value) return;

    const newFlow: Flow = {
      ...importedFile.flow,
      id: `flow-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
      name: `${importedFile.flow.name} (Imported)`,
      updatedAt: Date.now(),
    };
    const importedWorkspace = workspace.value;
    workspace.value.flows = [...flows.value, newFlow];
    registerFlowFileSession(
      flows.value.find((flow) => flow.id === newFlow.id) || newFlow,
      importedFile.path,
      importedFile.autoSave,
      () => {
        if (!importedWorkspace) return false;
        tabs.value
          .filter((tab) => tab.flowId === newFlow.id)
          .forEach((tab) => closeTab(tab.id));
        importedWorkspace.flows = importedWorkspace.flows?.filter(
          (flow) => flow.id !== newFlow.id,
        );
      },
      importedWorkspace.id,
    );
    openFlow(newFlow.id);
  }

  async function importExternalFlow() {
    try {
      if (!workspace.value) return;
      const files = await pickExternalFiles(true);
      if (!files.length) return;
      const target = workspace.value;
      let firstFlowId: string | undefined;
      const bundles = parseExternalFiles(files);
      for (const bundle of bundles) {
        const imported = bundleToFlows(bundle);
        if (!imported.flows.length) continue;
        target.folders = [
          ...target.folders,
          {
            ...imported.folder,
            order: target.folders.filter((folder) => !folder.parentId).length,
          },
        ];
        target.requests = [...target.requests, ...imported.requests];
        target.flows = [...(target.flows || []), ...imported.flows];
        firstFlowId ??= imported.flows[0].id;
      }
      if (!firstFlowId) {
        throw new Error("Nenhum fluxo ou sequência de requisições compatível foi encontrado nos arquivos selecionados.");
      }
      openFlow(firstFlowId);
      reportImportWarnings(bundles, "flow");
    } catch (err) {
      if (isAbortError(err)) return;
      console.error("Unable to import external flow.", err);
      showAppAlert(
        t("flow.alert.importExternal", {
          error: getErrorMessage(err),
        }),
      );
    }
  }

  function exportFlowById(flowId: string) {
    const flow = flows.value.find((f) => f.id === flowId);
    if (flow) exportFlowJson(flow);
  }

  function promptDeleteFlow(flowId: string) {
    flowToDelete.value = flows.value.find((f) => f.id === flowId) || null;
  }

  function cancelDeleteFlow() {
    flowToDelete.value = null;
  }

  function confirmDeleteFlow() {
    const flow = flowToDelete.value;
    if (!flow || !workspace.value) return;

    tabs.value
      .filter((tab) => tab.flowId === flow.id)
      .forEach((tab) => closeTab(tab.id));
    workspace.value.flows = flows.value.filter((f) => f.id !== flow.id);
    unregisterFileSessionsByOwner(flow.id);
    flowToDelete.value = null;
  }

  return {
    flows,
    flowToDelete,
    createFlow,
    importFlow,
    importExternalFlow,
    exportFlowById,
    promptDeleteFlow,
    cancelDeleteFlow,
    confirmDeleteFlow,
  };
}
