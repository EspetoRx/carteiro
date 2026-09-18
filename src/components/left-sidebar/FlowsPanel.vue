<!-- src/components/sidebar/FlowsPanel.vue -->
<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { Flow } from "../../types/flow.ts";
import type { Workspace, SavedRequest } from "../../types/sidebar.ts";
import type { Tab } from "../../types/tab.ts";
import { useFlowRunner } from "../../composables/useFlowRunner.ts";
import { useFlowFileHandler } from "../../composables/useFlowFileHandler.ts";
import FlowList from "./flows/FlowList.vue";
import FlowEditor from "../../components/flows/FlowEditor.vue";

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
const { fileInputRef, exportFlowJson, saveResultsJson } = useFlowFileHandler();

const workspace = computed(() => {
  return (
    props.workspaces.find((item) => item.id === props.activeWorkspaceId) ||
    props.workspaces[0]
  );
});

const flows = computed<Flow[]>(() => workspace.value?.flows || []);

const selectedFlow = computed(() => {
  const flow = flows.value.find((f) => f.id === selectedFlowId.value);
  if (flow && !flow.steps) flow.steps = [];
  return flow;
});

const currentRun = computed(() =>
  activeRun.value?.flowId === selectedFlow.value?.id ? activeRun.value : null,
);

watch(
  () => workspace.value,
  (newWs) => {
    if (!newWs) {
      localAvailableRequests.value = [];
      return;
    }

    const extracted: SavedRequest[] = [];
    function traverse(node: any) {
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
      id: req.id || (req as any)._id || `req-fallback-${idx}-${Date.now()}`,
      name: req.name || `Request ${idx + 1}`,
      method: req.method || "GET",
    }));
  },
  { immediate: true, deep: true },
);

watch(
  () => [props.activeWorkspaceId, props.initialFlowId],
  ([, newFlowId]) => {
    selectedFlowId.value =
      flows.value.find((flow) => flow.id === newFlowId)?.id ||
      flows.value[0]?.id ||
      null;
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
  selectedFlowId.value = workspace.value.flows[0]?.id || null;
}

async function executeFlow() {
  if (!selectedFlow.value || !workspace.value || isRunning.value) return;
  await runFlow(selectedFlow.value, workspace.value);
}

function triggerImportFlow() {
  fileInputRef.value?.click();
}

function handleImportFlow(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file || !workspace.value) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const content = e.target?.result as string;
      const importedFlow = JSON.parse(content) as Flow;
      if (
        !importedFlow.id ||
        !importedFlow.name ||
        !Array.isArray(importedFlow.steps)
      ) {
        alert("Invalid Flow JSON format.");
        return;
      }
      const newFlow: Flow = {
        ...importedFlow,
        id: `flow-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
        name: `${importedFlow.name} (Imported)`,
        updatedAt: Date.now(),
      };
      workspace.value.flows = [...flows.value, newFlow];
      selectedFlowId.value = newFlow.id;
      emit("open-flow", newFlow.id);
    } catch (err) {
      alert("Failed to parse JSON file.");
    } finally {
      target.value = "";
    }
  };
  reader.readAsText(file);
}
</script>

<template>
  <div class="flows-panel">
    <input
      ref="fileInputRef"
      type="file"
      accept=".json"
      style="display: none"
      @change="handleImportFlow"
    />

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
      v-if="selectedFlow && !compact"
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

<style scoped>
@import "./../../styles/sidebar/flows-panel.css";
</style>
