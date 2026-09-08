<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { Flow, FlowStep } from "../../types/flow";
import type { Workspace, SavedRequest } from "../../types/sidebar";
import { useFlowRunner } from "../../composables/useFlowRunner";
import { VueDraggableNext as Draggable } from "vue-draggable-next";

const props = defineProps<{
  workspaces: Workspace[];
  activeWorkspaceId: string;
  compact?: boolean;
  initialFlowId?: string;
}>();

const emit = defineEmits<{
  (e: "open-flow", flowId: string): void;
}>();

const selectedFlowId = ref<string | null>(props.initialFlowId || null);
const localAvailableRequests = ref<SavedRequest[]>([]);
const { activeRun, isRunning, runFlow, pauseOrResume, stop } = useFlowRunner();

// Estado reativo do draggable para os passos do fluxo
const draggableSteps = ref<FlowStep[]>([]);
const isDragging = ref(false);

const workspace = computed(() => {
  return (
    props.workspaces.find((item) => item.id === props.activeWorkspaceId) ||
    props.workspaces[0]
  );
});

const flows = computed<Flow[]>(() => workspace.value?.flows || []);

const selectedFlow = computed(() => {
  const flow = flows.value.find((f) => f.id === selectedFlowId.value);
  if (flow) {
    if (!flow.steps) flow.steps = [];
    if ((flow as any).iterations === undefined) (flow as any).iterations = 1;
  }
  return flow;
});

const currentRun = computed(() =>
  activeRun.value?.flowId === selectedFlow.value?.id ? activeRun.value : null,
);

// Sincroniza os passos selecionados com o array reativo do draggable
watch(
  () => selectedFlow.value?.steps,
  (newSteps) => {
    draggableSteps.value = newSteps ? [...newSteps] : [];
  },
  { immediate: true, deep: true },
);

function handleDragStart() {
  isDragging.value = true;
  document.body.classList.add("flows-dragging");
}

function handleDragEnd() {
  isDragging.value = false;
  document.body.classList.remove("flows-dragging");
  if (selectedFlow.value) {
    selectedFlow.value.steps = [...draggableSteps.value];
  }
}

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
      if (node.method || node.url || node.endpoint) {
        extracted.push(node);
      }
      if (node.requests && Array.isArray(node.requests)) {
        node.requests.forEach((child: any) => traverse(child));
      }
      if (node.folders && Array.isArray(node.folders)) {
        node.folders.forEach((child: any) => traverse(child));
      }
      if (node.items && Array.isArray(node.items)) {
        node.items.forEach((child: any) => traverse(child));
      }
    }

    if (newWs.requests && Array.isArray(newWs.requests)) {
      newWs.requests.forEach((r) => traverse(r));
    }
    if (newWs.folders && Array.isArray(newWs.folders)) {
      newWs.folders.forEach((f) => traverse(f));
    }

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

function addStep() {
  if (!selectedFlow.value) return;
  if (!selectedFlow.value.steps) {
    selectedFlow.value.steps = [];
  }
  const newStep: FlowStep & { repeat?: number } = {
    id: `flow-step-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
    requestId: localAvailableRequests.value[0]?.id || "",
    delayMs: 0,
    preRequestScript: "",
    testScript: "",
    repeat: 1,
  };
  selectedFlow.value.steps.push(newStep);
  draggableSteps.value = [...selectedFlow.value.steps];
}

function removeStep(index: number) {
  if (!selectedFlow.value || !selectedFlow.value.steps) return;
  const steps = [...selectedFlow.value.steps];
  steps.splice(index, 1);
  selectedFlow.value.steps = steps;
  draggableSteps.value = [...steps];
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
  draggableSteps.value = [...newSteps];
}

function createFlow() {
  if (!workspace.value) return;
  const flow: Flow & { iterations?: number } = {
    id: `flow-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
    name: `New Flow ${flows.value.length + 1}`,
    globalDelayMs: 0,
    steps: [],
    iterations: 1,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  workspace.value.flows = [...flows.value, flow as Flow];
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

async function executeFlow() {
  if (!selectedFlow.value || !workspace.value || isRunning.value) return;

  const iterations = Math.max(
    1,
    Number((selectedFlow.value as any).iterations) || 1,
  );

  // Executa o fluxo N vezes sequencialmente
  for (let i = 0; i < iterations; i++) {
    if (isRunning.value) {
      // Se já houver uma execução em andamento nas iterações, aguarda terminar ou para
      break;
    }
    await runFlow(selectedFlow.value, workspace.value);
  }
}
</script>

<template>
  <div class="flows-panel" :class="{ 'flows-shell--dragging': isDragging }">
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

        <label
          class="flow-delay-control inline-delay"
          title="Iterations / Loops"
        >
          <span>Loops</span>
          <input
            v-model.number="(selectedFlow as any).iterations"
            type="number"
            min="1"
            step="1"
          />
        </label>

        <label class="flow-delay-control inline-delay">
          <span>Global delay</span>
          <input
            v-model.number="selectedFlow.globalDelayMs"
            type="number"
            min="0"
            step="100"
          />
          <span>ms</span>
        </label>

        <div class="flow-run-actions-inline">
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

        <button
          class="flow-icon-button danger"
          title="Delete flow"
          @click="removeFlow(selectedFlow.id)"
        >
          x
        </button>
      </div>

      <div class="flow-builder-container">
        <!-- Coluna de Steps com VueDraggable -->
        <div class="flow-builder-column">
          <div class="flow-builder-header-row">
            <div class="flow-builder-title">
              Flow Steps ({{ draggableSteps.length || 0 }})
            </div>
            <button
              class="flow-action-button"
              title="Add Step"
              @click="addStep"
            >
              + Add Step
            </button>
          </div>

          <Draggable
            v-model="draggableSteps"
            class="force-visible-list"
            item-key="id"
            :animation="150"
            ghost-class="flow-step--ghost"
            chosen-class="flow-step--chosen"
            drag-class="flow-step--dragging"
            :fallback-on-body="true"
            :force-fallback="true"
            :fallback-tolerance="3"
            @start="handleDragStart"
            @end="handleDragEnd"
          >
            <div
              v-for="(step, index) in draggableSteps"
              :key="step.id"
              class="flow-step"
              :class="{
                running: currentRun?.currentStepId === step.id,
                failed: currentRun?.results.find(
                  (result: any) => result.stepId === step.id,
                )?.error,
              }"
            >
              <div class="flow-step-header">
                <span class="step-drag-handle" title="Drag to reorder">⋮⋮</span>
                <span class="step-index">#{{ index + 1 }}</span>
                <select v-model="step.requestId" class="flow-request-select">
                  <option
                    v-for="req in localAvailableRequests"
                    :key="req.id"
                    :value="req.id"
                  >
                    [{{ req.method || "GET" }}] {{ req.name }}
                  </option>
                </select>
                <button
                  class="flow-step-action"
                  title="Duplicate step"
                  @click="duplicateStep(index)"
                >
                  📋
                </button>
                <button
                  class="flow-step-action danger"
                  title="Remove step"
                  @click="removeStep(index)"
                >
                  🗑️
                </button>
              </div>

              <div class="step-controls-row">
                <label class="flow-delay-control step-delay">
                  <span>Pre delay</span>
                  <input
                    v-model.number="step.delayMs"
                    type="number"
                    min="0"
                    step="100"
                  />
                  <span>ms</span>
                </label>

                <label class="flow-delay-control step-repeat">
                  <span>Repeat</span>
                  <input
                    v-model.number="(step as any).repeat"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="1"
                  />
                </label>
              </div>

              <details class="flow-step-scripts">
                <summary>Scripts</summary>
                <label>
                  Pre-request
                  <textarea
                    v-model="step.preRequestScript"
                    placeholder="ct.env.set('token', '...')"
                  ></textarea>
                </label>
                <label>
                  Tests
                  <textarea
                    v-model="step.testScript"
                    placeholder="test('status', () => expect(response.status).toBe(200));"
                  ></textarea>
                </label>
              </details>
            </div>

            <div
              v-if="!draggableSteps || draggableSteps.length === 0"
              class="flow-drop-hint"
            >
              No steps added yet. Click "+ Add Step" to build your flow.
            </div>
          </Draggable>
        </div>

        <!-- Coluna de Respostas -->
        <div class="flow-builder-column responses-column">
          <div class="flow-builder-title">Execution Responses &amp; Logs</div>
          <div class="force-visible-list response-output-container">
            <div
              v-if="
                !currentRun ||
                !currentRun.results ||
                currentRun.results.length === 0
              "
              class="flows-empty"
            >
              Run the flow to inspect execution responses here.
            </div>

            <div
              v-for="result in currentRun?.results || []"
              :key="result.stepId + '-' + (result.durationMs || 0)"
              class="flow-step-output-card"
            >
              <div class="output-card-header">
                <span class="output-step-name">
                  Step ID: {{ result.stepId }}
                </span>
                <span v-if="result.error" class="status-badge error">
                  Error
                </span>
                <span v-else-if="result.response" class="status-badge success">
                  {{ result.response.status }} {{ result.response.status_text }}
                </span>
              </div>
              <div v-if="result.error" class="flow-output-error">
                {{ result.error }}
              </div>
              <div v-if="result.response">
                <div class="output-meta-info">
                  Duration: {{ result.durationMs.toFixed(0) }} ms
                </div>
                <div v-if="result.testResult" class="output-tests">
                  Tests passed:
                  {{
                    result.testResult.assertions?.filter((a: any) => a.passed)
                      .length || 0
                  }}
                </div>
                <pre class="response-body-pre">{{ result.response.body }}</pre>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
@import "./../../styles/sidebar/flows-panel.css";
</style>
