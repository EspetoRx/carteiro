import { computed, ref, type Ref } from "vue";
import type { Flow } from "../types/flow";
import type { Workspace } from "../types/sidebar";
import type { Tab } from "../types/tab";
import { useFlowFileHandler } from "./useFlowFileHandler";

// Ações de flow acionadas pelo header e pelo menu nativo, fora do painel lateral.
export function useFlowActions(options: {
  workspaces: Ref<Workspace[]>;
  activeWorkspaceId: Ref<string>;
  tabs: Ref<Tab[]>;
  openFlow: (flowId: string) => void;
  closeTab: (tabId: string) => void;
}) {
  const { workspaces, activeWorkspaceId, tabs, openFlow, closeTab } = options;
  const { exportFlowJson } = useFlowFileHandler();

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

  function importFlow() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,.cflw";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file || !workspace.value) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const imported = JSON.parse(e.target?.result as string) as Flow;
          if (
            !imported.id ||
            !imported.name ||
            !Array.isArray(imported.steps)
          ) {
            alert("Invalid Flow JSON format.");
            return;
          }
          const newFlow: Flow = {
            ...imported,
            id: `flow-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
            name: `${imported.name} (Imported)`,
            updatedAt: Date.now(),
          };
          workspace.value!.flows = [...flows.value, newFlow];
          openFlow(newFlow.id);
        } catch {
          alert("Failed to parse JSON file.");
        }
      };
      reader.readAsText(file);
    };
    input.click();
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
