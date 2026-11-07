<!-- src/components/sidebar/FlowsPanel.vue -->
<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { Flow } from "../../types/flows/flow.ts";
import type { Workspace, SavedRequest } from "../../types/workspaces/workspace";
import type { Tab } from "../../types/app/tab";
import { useFlowRunner } from "../../composables/flows/useFlowRunner";
import {
  registerFlowFileSession,
  useFlowFileHandler,
} from "../../composables/flows/useFlowFileHandler";
import FlowList from "./FlowList.vue";
import { unregisterFileSessionsByOwner } from "../../composables/files/useFileSessions";
import FlowEditor from "./FlowEditor.vue";

type RequestCollectionNode = Partial<SavedRequest> & {
  _id?: string;
  endpoint?: string;
  requests?: RequestCollectionNode[];
  folders?: RequestCollectionNode[];
  items?: RequestCollectionNode[];
};

const props = defineProps<{
  workspaces: Workspace[];
  activeWorkspaceId: string;
  compact?: boolean;
  initialFlowId?: string;
  tabs?: Tab[];
}>();

const emit = defineEmits<{
  (e: "open-flow", flowId: string): void;
  (e: "close-tab", tabId: string): void;
}>();

const selectedFlowId = ref<string | null>(props.initialFlowId || null);
const localAvailableRequests = ref<SavedRequest[]>([]);

const { activeRun, isRunning, runFlow, pauseOrResume, stop } = useFlowRunner();
const { exportFlowJson, importFlowFile, saveResultsJson } =
  useFlowFileHandler();

const workspace = computed(() => {
  return (
    props.workspaces.find((item) => props.initialFlowId
      ? item.flows?.some(flow => flow.id === props.initialFlowId)
      : item.id === props.activeWorkspaceId)
  );
});

const flows = computed<Flow[]>(() => workspace.value?.flows || []);

const selectedFlow = computed(() => {
  const flow = flows.value.find((f) => f.id === selectedFlowId.value);
  if (flow && !flow.steps) flow.steps = [];
  return flow;
});

const currentRun = computed(() =>
  activeRun.value?.flowId === selectedFlow.value?.id ? activeRun.value : selectedFlow.value?.lastRun || null,
);

watch(
  () => workspace.value,
  (newWs) => {
    if (!newWs) {
      localAvailableRequests.value = [];
      return;
    }

    const extracted: RequestCollectionNode[] = [];
    function traverse(node: RequestCollectionNode | null) {
      if (!node) return;
      if (node.method || node.url || node.endpoint) extracted.push(node);
      if (node.requests && Array.isArray(node.requests))
        node.requests.forEach(traverse);
      if (node.folders && Array.isArray(node.folders))
        node.folders.forEach(traverse);
      if (node.items && Array.isArray(node.items)) node.items.forEach(traverse);
    }

    if (newWs.requests) newWs.requests.forEach(traverse);
    if (newWs.folders) newWs.folders.forEach(traverse);

    localAvailableRequests.value = extracted.map((req, idx) => ({
      ...req,
      id: req.id || req._id || `req-fallback-${idx}-${Date.now()}`,
      folderId: req.folderId ?? null,
      name: req.name || `Request ${idx + 1}`,
      method: req.method || "GET",
      url: req.url || req.endpoint || "",
    }));
  },
  { immediate: true, deep: true },
);

watch(
  () => [props.activeWorkspaceId, props.initialFlowId],
  ([, activeFlowId]) => {
    selectedFlowId.value =
      flows.value.find((flow) => flow.id === activeFlowId)?.id ?? null;
  },
  { immediate: true },
);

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
  selectedFlowId.value = flow.id;
  emit("open-flow", flow.id);
}

function selectFlow(flowId: string) {
  selectedFlowId.value = flowId;
  emit("open-flow", flowId);
}

function removeFlow(flowId: string) {
  if (!workspace.value) return;
  workspace.value.flows = flows.value.filter((flow) => flow.id !== flowId);
  unregisterFileSessionsByOwner(flowId);
  selectedFlowId.value =
    workspace.value.flows.find((flow) => flow.id === props.initialFlowId)?.id ??
    null;
}

async function executeFlow() {
  if (!selectedFlow.value || !workspace.value || isRunning.value) return;
  await runFlow(selectedFlow.value, workspace.value);
}

async function triggerImportFlow() {
  const importedFile = await importFlowFile();
  if (!importedFile || !workspace.value) return;

  const newFlow: Flow = {
    ...importedFile.flow,
    id: `flow-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
    name: `${importedFile.flow.name} (Imported)`,
    updatedAt: Date.now(),
  };
  workspace.value.flows = [...flows.value, newFlow];
  registerFlowFileSession(
    flows.value.find((flow) => flow.id === newFlow.id) || newFlow,
    importedFile.path,
    importedFile.autoSave,
    undefined,
    workspace.value.id,
  );
  selectedFlowId.value = newFlow.id;
  emit("open-flow", newFlow.id);
}
</script>

<template>
  <div class="flows-panel">
    <FlowList
      v-if="compact"
      :flows="flows"
      :selected-flow-id="selectedFlowId"
      :tabs="tabs"
      @select="selectFlow"
      @import="triggerImportFlow"
      @create="createFlow"
      @delete="removeFlow"
      @close-tab="(tabId) => emit('close-tab', tabId)"
    />

    <FlowEditor
      v-if="selectedFlow && workspace && !compact"
      :flow="selectedFlow"
      :workspace="workspace"
      :is-running="isRunning"
      :current-run="currentRun"
      :available-requests="localAvailableRequests"
      @execute="executeFlow"
      @pause-resume="pauseOrResume"
      @stop="stop"
      @export="
        () => {
          if (selectedFlow) exportFlowJson(selectedFlow);
        }
      "
      @save-results="() => saveResultsJson(currentRun, selectedFlow?.name)"
      @clear-results="
        () => {
          if (currentRun) {
            currentRun.results = [];
            currentRun.currentStepId = undefined;
            currentRun.status = 'idle';
          }
          if (selectedFlow) {
            selectedFlow.lastRun = undefined;
          }
        }
      "
      @delete="
        () => {
          if (selectedFlow) removeFlow(selectedFlow.id);
        }
      "
      @update:steps="
        (newSteps) => {
          if (selectedFlow) selectedFlow.steps = newSteps;
        }
      "
    />
  </div>
</template>

<style scoped src="../../styles/flows/flows-panel.css"></style>
