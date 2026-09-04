<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { VueDraggableNext as Draggable } from "vue-draggable-next";
import type { Flow, FlowStep } from "../../types/flow";
import type { Workspace, SavedRequest } from "../../types/sidebar";
import { useFlowRunner } from "../../composables/useFlowRunner";

const props = defineProps<{
  workspaces: Workspace[];
  activeWorkspaceId: string;
  compact?: boolean;
  initialFlowId?: string;
}>();

const emit = defineEmits<{
  (e: "open-flow", flowId: string): void;
}>();

const selectedFlowId = ref<string | null>(null);
const localAvailableRequests = ref<SavedRequest[]>([]);
const { activeRun, isRunning, runFlow, pauseOrResume, stop } = useFlowRunner();

const workspace = computed(() => {
  const ws =
    props.workspaces.find((item) => item.id === props.activeWorkspaceId) ||
    props.workspaces[0];
  console.log("[DEBUG Workspace Atual]:", ws);
  return ws;
});

const flows = computed<Flow[]>(() => workspace.value?.flows || []);
const selectedFlow = computed(() => {
  return flows.value.find((f) => f.id === selectedFlowId.value);
});

const currentRun = computed(() =>
  activeRun.value?.flowId === selectedFlow.value?.id ? activeRun.value : null,
);

watch(
  () => workspace.value,
  (newWs) => {
    console.log(
      "[DEBUG Watch Workspace] Workspace alterado ou inicializado:",
      newWs,
    );
    if (!newWs) {
      localAvailableRequests.value = [];
      return;
    }

    const extracted: SavedRequest[] = [];

    function traverse(node: any, depth = 0) {
      if (!node) return;
      console.log(
        `[DEBUG Traversal depth ${depth}] Analisando nó:`,
        node?.name || node?.id || node,
      );

      if (node.method || node.url || node.endpoint) {
        console.log("[DEBUG Request Encontrada!]:", node);
        extracted.push(node);
      }
      if (node.requests && Array.isArray(node.requests)) {
        node.requests.forEach((child: any) => traverse(child, depth + 1));
      }
      if (node.folders && Array.isArray(node.folders)) {
        node.folders.forEach((child: any) => traverse(child, depth + 1));
      }
      if (node.items && Array.isArray(node.items)) {
        node.items.forEach((child: any) => traverse(child, depth + 1));
      }
    }

    if (newWs.requests && Array.isArray(newWs.requests)) {
      newWs.requests.forEach((r) => traverse(r, 1));
    }
    if (newWs.folders && Array.isArray(newWs.folders)) {
      newWs.folders.forEach((f) => traverse(f, 1));
    }

    console.log("[DEBUG Total Extraído cru]:", extracted.length);

    localAvailableRequests.value = extracted.map((req, idx) => ({
      ...req,
      id: req.id || `req-fallback-${idx}-${Date.now()}`,
      name: req.name || `Request ${idx + 1}`,
      method: req.method || "GET",
    }));

    console.log(
      "[DEBUG localAvailableRequests final mapeado]:",
      localAvailableRequests.value,
    );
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

function createStep(request: SavedRequest): FlowStep {
  return {
    id: `flow-step-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
    requestId: request.id,
    delayMs: 0,
    preRequestScript: "",
    testScript: "",
  };
}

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
  if (props.compact) emit("open-flow", flowId);
}

function removeFlow(flowId: string) {
  if (!workspace.value) return;
  workspace.value.flows = flows.value.filter((flow) => flow.id !== flowId);
  selectedFlowId.value = workspace.value.flows[0]?.id || null;
}

function duplicateStep(index: number) {
  if (!selectedFlow.value || !selectedFlow.value.steps) return;
  const original = selectedFlow.value.steps[index];
  const newSteps = [...selectedFlow.value.steps];
  newSteps.splice(index + 1, 0, {
    ...original,
    id: `flow-step-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
  });
  selectedFlow.value.steps = newSteps;
}

function requestFor(step: FlowStep) {
  return (
    localAvailableRequests.value.find(
      (request) => request.id === step.requestId,
    ) ||
    workspace.value?.requests?.find((request) => request.id === step.requestId)
  );
}

function formatDelay(delayMs: number) {
  return delayMs > 0 ? `${delayMs} ms` : "No delay";
}

async function executeFlow() {
  if (!selectedFlow.value || !workspace.value || isRunning.value) return;
  await runFlow(selectedFlow.value, workspace.value);
}
</script>

<template>
  <div class="flows-panel">
    <header v-if="compact" class="flows-header">
      <span>Runs &amp; Flows</span>
      <button class="flow-icon-button" title="New flow" @click="createFlow">
        +
      </button>
    </header>

    <div v-if="compact" class="flow-list">
      <button
        v-for="flow in flows"
        :key="flow.id"
        class="flow-list-item"
        :class="{ active: selectedFlowId === flow.id }"
        @click="selectFlow(flow.id)"
      >
        <span class="flow-list-name">{{ flow.name }}</span>
        <span>{{ flow.steps?.length || 0 }}</span>
      </button>
      <div v-if="flows.length === 0" class="flows-empty">
        No flows in this workspace.
      </div>
    </div>

    <section v-if="selectedFlow && !compact" class="flow-editor">
      <div class="flow-title-row">
        <input v-model="selectedFlow.name" aria-label="Flow name" />
        <button
          class="flow-icon-button danger"
          title="Delete flow"
          @click="removeFlow(selectedFlow.id)"
        >
          x
        </button>
      </div>

      <label class="flow-delay-control">
        <span>Global hold between calls</span>
        <input
          v-model.number="selectedFlow.globalDelayMs"
          type="number"
          min="0"
          step="100"
        />
        <span>ms</span>
      </label>

      <div class="flow-run-actions">
        <button
          class="flow-run-button"
          :disabled="isRunning"
          @click="executeFlow"
        >
          Run flow
        </button>
        <button
          v-if="isRunning"
          class="flow-secondary-button"
          @click="pauseOrResume"
        >
          {{ currentRun?.status === "paused" ? "Resume" : "Hold" }}
        </button>
        <button v-if="isRunning" class="flow-secondary-button" @click="stop">
          Stop
        </button>
      </div>

      <!-- Caixa de Debug Visual na Tela -->
      <div
        style="
          background: #222;
          color: #00ffcc;
          padding: 6px;
          font-size: 11px;
          margin-top: 6px;
          border-radius: 4px;
        "
      >
        DEBUG INFO: Itens na lista = {{ localAvailableRequests.length }} |
        Workspace ID = {{ activeWorkspaceId }}
      </div>

      <div class="flow-builder-container">
        <!-- Coluna Esquerda -->
        <div class="flow-builder-column">
          <div class="flow-builder-title">
            Collection requests ({{ localAvailableRequests.length }})
          </div>

          <div class="force-visible-list">
            <Draggable
              :list="localAvailableRequests"
              :item-key="(item: SavedRequest) => item.id"
              class="draggable-inner-wrapper source-drop-zone"
              tag="div"
              :group="{ name: 'shared-flow-group', pull: 'clone', put: false }"
              :sort="false"
              :clone="createStep"
            >
              <div
                v-for="request in localAvailableRequests"
                :key="request.id"
                class="flow-request-source-item"
                :title="request.name"
              >
                <span
                  :class="[
                    'flow-method',
                    (request.method || 'GET').toLowerCase(),
                  ]"
                >
                  {{ request.method || "GET" }}
                </span>
                <span class="flow-item-name">{{ request.name }}</span>
              </div>
            </Draggable>

            <div v-if="localAvailableRequests.length === 0" class="flows-empty">
              No requests available in workspace collection.
            </div>
          </div>
        </div>

        <!-- Coluna Direita -->
        <div class="flow-builder-column">
          <div class="flow-builder-title">
            Flow steps ({{ selectedFlow.steps?.length || 0 }})
          </div>

          <div class="force-visible-list">
            <Draggable
              v-model="selectedFlow.steps"
              item-key="id"
              class="draggable-inner-wrapper target-drop-zone"
              tag="div"
              :group="{ name: 'shared-flow-group', pull: true, put: true }"
            >
              <template #item="{ element: step, index }">
                <article
                  class="flow-step"
                  :class="{
                    running: currentRun?.currentStepId === step.id,
                    failed: currentRun?.results.find(
                      (result: any) => result.stepId === step.id,
                    )?.error,
                  }"
                >
                  <div class="flow-step-header">
                    <span class="flow-step-drag" title="Drag to reorder"
                      >::</span
                    >
                    <span
                      :class="[
                        'flow-method',
                        (requestFor(step)?.method || 'GET').toLowerCase(),
                      ]"
                    >
                      {{ requestFor(step)?.method || "?" }}
                    </span>
                    <strong
                      class="flow-item-name"
                      :title="requestFor(step)?.name || 'Deleted request'"
                    >
                      {{ requestFor(step)?.name || "Deleted request" }}
                    </strong>
                    <button
                      class="flow-step-action"
                      title="Repeat step"
                      @click="duplicateStep(index)"
                    >
                      +
                    </button>
                    <button
                      class="flow-step-action danger"
                      title="Remove step"
                      @click="selectedFlow.steps.splice(index, 1)"
                    >
                      x
                    </button>
                  </div>
                  <label class="flow-delay-control step-delay">
                    <span>Hold before this call</span>
                    <input
                      v-model.number="step.delayMs"
                      type="number"
                      min="0"
                      step="100"
                    />
                    <span>{{ formatDelay(step.delayMs) }}</span>
                  </label>
                  <details class="flow-step-scripts">
                    <summary>Scripts</summary>
                    <label
                      >Pre-request
                      <textarea
                        v-model="step.preRequestScript"
                        placeholder="ct.env.set('token', '...')"
                      ></textarea>
                    </label>
                    <label
                      >Tests
                      <textarea
                        v-model="step.testScript"
                        placeholder="test('status', () => expect(response.status).toBe(200));"
                      ></textarea>
                    </label>
                  </details>
                  <div
                    v-if="
                      currentRun?.results.find(
                        (result: any) => result.stepId === step.id,
                      )
                    "
                    class="flow-step-output"
                  >
                    <template
                      v-for="result in currentRun.results.filter(
                        (item: any) => item.stepId === step.id,
                      )"
                      :key="result.stepId"
                    >
                      <span v-if="result.error" class="flow-output-error">{{
                        result.error
                      }}</span>
                      <span v-else-if="result.response">
                        {{ result.response.status }}
                        {{ result.response.status_text }} ·
                        {{ result.durationMs.toFixed(0) }} ms
                      </span>
                      <span v-if="result.testResult">
                        {{
                          result.testResult.assertions.filter(
                            (item: any) => item.passed,
                          ).length
                        }}/{{ result.testResult.assertions.length }} tests
                        passed
                      </span>
                      <pre v-if="result.response?.body">{{
                        result.response.body
                      }}</pre>
                    </template>
                  </div>
                </article>
              </template>
            </Draggable>

            <div
              v-if="!selectedFlow.steps || selectedFlow.steps.length === 0"
              class="flow-drop-hint"
            >
              Drag collection requests here to build this flow.
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
@import "./../../styles/sidebar/flows-panel.css";

.flow-editor {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.flow-builder-container {
  display: flex;
  gap: 16px;
  margin-top: 12px;
  flex: 1;
  min-height: 200px;
}

.flow-builder-column {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  height: 100%;
}

.force-visible-list {
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow-y: auto;
  background: rgba(0, 0, 0, 0.15);
  border: 1px dashed var(--border-color, #444);
  border-radius: 8px;
  padding: 8px;
  min-height: 100px;
}

.draggable-inner-wrapper {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 100px;
  width: 100%;
}

.source-drop-zone {
  min-height: 100px;
}

.target-drop-zone {
  min-height: 100px;
}

.flow-request-source-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  background-color: var(--bg-secondary, #2a2a2a);
  border: 1px solid var(--border-color, #3a3a3a);
  border-radius: 6px;
  cursor: grab;
  user-select: none;
  margin-bottom: 8px;
  box-sizing: border-box;
}

.flow-request-source-item:active {
  cursor: grabbing;
}

.flow-item-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
  min-width: 0;
}

.flow-step-header {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.flow-step-header .flow-item-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
