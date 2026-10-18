import { computed, ref, type Ref } from "vue";
import type { Flow } from "../../types/flows/flow";
import type { Workspace } from "../../types/workspaces/workspace";
import type { Tab } from "../../types/app/tab";
import { unregisterFileSessionsByOwner } from "../files/useFileSessions";
import {
  registerFlowFileSession,
  useFlowFileHandler,
} from "./useFlowFileHandler";

// Ações de flow acionadas pelo header e pelo menu nativo, fora do painel lateral.
export function useFlowActions(options: {
  workspaces: Ref<Workspace[]>;
  activeWorkspaceId: Ref<string>;
  tabs: Ref<Tab[]>;
  openFlow: (flowId: string) => void;
  closeTab: (tabId: string) => void;
}) {
  const { workspaces, activeWorkspaceId, tabs, openFlow, closeTab } = options;
  const { exportFlowJson, importFlowFile } = useFlowFileHandler();

  const flowToDelete = ref<Flow | null>(null);

  const workspace = computed(
    () =>
      workspaces.value.find((w) => w.id === activeWorkspaceId.value) ||
      workspaces.value[0],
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
    exportFlowById,
    promptDeleteFlow,
    cancelDeleteFlow,
    confirmDeleteFlow,
  };
}
