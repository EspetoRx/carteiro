<script setup lang="ts">
import { resizeKeyboardValue } from "../../utils/app/resizeKeyboard";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import type { Flow, FlowStep, FlowRun } from "../../types/flows/flow";
import type { Workspace } from "../../types/workspaces/workspace";
import { VueDraggableNext as Draggable } from "vue-draggable-next";
import { PhColumns, PhPlus } from "@phosphor-icons/vue";
import { useFlowSteps, type FlowRequest } from "../../composables/flows/editor/useFlowSteps";
import { useFlowFiles } from "../../composables/flows/editor/useFlowFiles";
import { useI18n } from "../../i18n";
import FlowToolbar from "./editor/FlowToolbar.vue";
import FlowStepCard from "./editor/FlowStepCard.vue";
import FlowResults from "./editor/FlowResults.vue";

const FLOW_LAYOUT_STORAGE_KEY = "carteiro:flows-execution-layout";
const FLOW_HORIZONTAL_SPLIT_STORAGE_KEY = "carteiro:flows-horizontal-split";
const FLOW_VERTICAL_SPLIT_STORAGE_KEY = "carteiro:flows-vertical-split";
const MIN_FLOW_SPLIT = 20;
const MAX_FLOW_SPLIT = 80;

function getStoredSplit(key: string) {
  try {
    const stored = Number(localStorage.getItem(key));
    return Number.isFinite(stored) && stored >= MIN_FLOW_SPLIT && stored <= MAX_FLOW_SPLIT
      ? stored
      : 50;
  } catch {
    return 50;
  }
}

function getInitialHorizontalLayout() {
  try {
    return localStorage.getItem(FLOW_LAYOUT_STORAGE_KEY) !== "vertical";
  } catch {
    return true;
  }
}

const props = defineProps<{
  flow: Flow;
  workspace: Workspace;
  isRunning: boolean;
  currentRun: FlowRun | null;
  availableRequests: FlowRequest[];
}>();
const { t } = useI18n();
const announcement = ref("");
watch(() => [props.currentRun?.status, props.currentRun?.results.length] as const, ([status, count]) => {
  if (!status || status === "idle") return;
  const labels = {
    running: "a11y.flowRunning",
    paused: "a11y.flowPaused",
    completed: "a11y.flowCompleted",
    stopped: "a11y.flowStopped",
    error: "a11y.flowFailed",
  } as const;
  const results = props.currentRun?.results ?? [];
  const failures = results.filter(result => result.error || (result.response?.status ?? 0) >= 400).length;
  const testsFailed = results.reduce((total, result) => total + [result.testResult, result.postRequestResult]
    .reduce((sum, script) => sum + (script?.assertions.filter(assertion => !assertion.passed).length ?? 0) + (script?.error ? 1 : 0), 0), 0);
  announcement.value = t("a11y.flowProgress", { state: t(labels[status]), count: count ?? 0, failures, testsFailed });
}, { flush: "post" });
const isLayoutHorizontal = ref(getInitialHorizontalLayout());
const isCompactViewport = ref(
  typeof window !== "undefined" && window.innerWidth <= 640,
);
const isStackedLayout = computed(
  () => !isLayoutHorizontal.value || isCompactViewport.value,
);
const horizontalSplit = ref(
  getStoredSplit(FLOW_HORIZONTAL_SPLIT_STORAGE_KEY),
);
const verticalSplit = ref(getStoredSplit(FLOW_VERTICAL_SPLIT_STORAGE_KEY));
const flowBuilderContainer = ref<HTMLElement | null>(null);
const isPanelsResizing = ref(false);
const activeSplit = computed(() =>
  isStackedLayout.value ? verticalSplit.value : horizontalSplit.value,
);
const flowBuilderStyle = computed(() => ({
  "--flow-builder-split": `${activeSplit.value}%`,
}));
const emit = defineEmits<{
  (event: "execute" | "pause-resume" | "stop" | "export" | "save-results" | "clear-results" | "delete"): void;
  (event: "update:steps", steps: FlowStep[]): void;
}>();
const {
  draggableSteps, isDragging, enhancedAvailableRequests, handleDragStart, handleDragEnd,
  handleRequestChange, updateStepControls, normalizeStepControls, addStep, removeStep, duplicateStep,
} = useFlowSteps(props, steps => emit("update:steps", steps));
const { handleSaveResultsCustom, handleExportFlowCustom } = useFlowFiles(props);

function updateCompactViewport() {
  isCompactViewport.value = window.innerWidth <= 640;
}

function saveSplit(value: number, stacked: boolean) {
  try {
    localStorage.setItem(
      stacked
        ? FLOW_VERTICAL_SPLIT_STORAGE_KEY
        : FLOW_HORIZONTAL_SPLIT_STORAGE_KEY,
      String(value),
    );
  } catch (error) {
    console.error("Unable to save flow panel size preference.", error);
  }
}

function updateSplitFromPointer(event: PointerEvent) {
  const container = flowBuilderContainer.value;
  if (!isPanelsResizing.value || !container) return;
  const rect = container.getBoundingClientRect();
  const size = isStackedLayout.value ? rect.height : rect.width;
  if (size <= 0) return;
  const offset = isStackedLayout.value
    ? event.clientY - rect.top
    : event.clientX - rect.left;
  const nextSplit = Math.min(
    MAX_FLOW_SPLIT,
    Math.max(MIN_FLOW_SPLIT, (offset / size) * 100),
  );
  if (isStackedLayout.value) verticalSplit.value = nextSplit;
  else horizontalSplit.value = nextSplit;
}

function stopResizingPanels() {
  if (!isPanelsResizing.value) return;
  isPanelsResizing.value = false;
  window.removeEventListener("pointermove", updateSplitFromPointer);
  window.removeEventListener("pointerup", stopResizingPanels);
  window.removeEventListener("pointercancel", stopResizingPanels);
  document.body.style.removeProperty("cursor");
  document.body.style.removeProperty("user-select");
  saveSplit(activeSplit.value, isStackedLayout.value);
}

function startResizingPanels(event: PointerEvent) {
  if (event.button !== 0 || !flowBuilderContainer.value) return;
  event.preventDefault();
  isPanelsResizing.value = true;
  document.body.style.cursor = isStackedLayout.value ? "row-resize" : "col-resize";
  document.body.style.userSelect = "none";
  window.addEventListener("pointermove", updateSplitFromPointer);
  window.addEventListener("pointerup", stopResizingPanels);
  window.addEventListener("pointercancel", stopResizingPanels);
}

function handleSplitKeydown(event: KeyboardEvent) {
  const keys = isStackedLayout.value
    ? ["ArrowUp", "ArrowDown"]
    : ["ArrowLeft", "ArrowRight"];
  const nextSplit = resizeKeyboardValue(event, activeSplit.value, MIN_FLOW_SPLIT,
    MAX_FLOW_SPLIT, 50, keys[1], keys[0], 2);
  if (nextSplit === undefined) return;
  if (isStackedLayout.value) verticalSplit.value = nextSplit;
  else horizontalSplit.value = nextSplit;
  saveSplit(nextSplit, isStackedLayout.value);
}

function resetSplit() {
  if (isStackedLayout.value) verticalSplit.value = 50;
  else horizontalSplit.value = 50;
  saveSplit(50, isStackedLayout.value);
}

function toggleLayout() {
  isLayoutHorizontal.value = !isLayoutHorizontal.value;
  try {
    localStorage.setItem(
      FLOW_LAYOUT_STORAGE_KEY,
      isLayoutHorizontal.value ? "horizontal" : "vertical",
    );
  } catch (error) {
    console.error("Unable to save flow execution layout preference.", error);
  }
}

onMounted(() => window.addEventListener("resize", updateCompactViewport));
onUnmounted(() => {
  window.removeEventListener("resize", updateCompactViewport);
  stopResizingPanels();
});
</script>

<template>
  <section
    :id="`flow-editor-${flow.id}`"
    role="region"
    :aria-label="flow.name"
    class="flow-editor"
    :class="{ 'flows-shell--dragging': isDragging }"
  >
    <p class="sr-only flow-announcement" role="status" aria-live="polite" aria-atomic="true">{{ announcement }}</p>
    <FlowToolbar
      :flow="flow"
      :is-running="isRunning"
      :current-run="currentRun"
      @execute="emit('execute')"
      @pause-resume="emit('pause-resume')"
      @stop="emit('stop')"
      @export="handleExportFlowCustom"
      @save-results="handleSaveResultsCustom"
      @clear-results="emit('clear-results')"
    />
    <div
      ref="flowBuilderContainer"
      class="flow-builder-container"
      :class="[
        { 'flow-builder-container--stacked': isStackedLayout },
        { 'is-resizing': isPanelsResizing },
      ]"
      :style="flowBuilderStyle"
    >
      <div class="flow-builder-column">
        <div class="flow-builder-header-row">
          <div class="flow-builder-title">
            {{ t("flow.runner.steps", { count: draggableSteps.length || 0 }) }}
          </div>
          <div class="flow-step-header-actions">
            <button
              class="flow-action-button"
              :title="t('flow.runner.addStep')"
              @click="addStep"
            >
              <PhPlus :size="14" weight="regular" />
              {{ t("flow.runner.addStep") }}
            </button>
            <button
              v-if="!isLayoutHorizontal"
              class="flow-icon-button flow-layout-toggle"
              type="button"
              :title="t('flow.layout.switchToHorizontal')"
              :aria-label="t('flow.layout.switchToHorizontal')"
              :aria-pressed="isLayoutHorizontal"
              @click="toggleLayout"
            >
              <PhColumns :size="18" aria-hidden="true" />
            </button>
          </div>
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
          :handle="'.step-drag-handle'"
          @start="handleDragStart"
          @end="handleDragEnd"
        >
          <FlowStepCard
            v-for="(step, index) in draggableSteps"
            :key="step.id"
            :step="step"
            :index="index"
            :requests="enhancedAvailableRequests"
            :current-run="currentRun"
            @request-change="handleRequestChange(step)"
            @change="updateStepControls"
            @normalize="normalizeStepControls(step)"
            @duplicate="duplicateStep(index)"
            @remove="removeStep(index)"
          />
          <div v-if="draggableSteps.length === 0" class="flow-drop-hint">
            {{ t("flow.runner.noSteps", { addStep: t("flow.runner.addStep") }) }}
          </div>
        </Draggable>
      </div>
      <div
        class="flow-panels-resize-handle"
        :class="{
          'flow-panels-resize-handle--horizontal': isStackedLayout,
          'is-resizing': isPanelsResizing,
        }"
        role="separator"
        :aria-orientation="isStackedLayout ? 'horizontal' : 'vertical'"
        :aria-label="t('layout.resizePanels')"
        :aria-valuenow="Math.round(activeSplit)"
        :aria-valuemin="MIN_FLOW_SPLIT"
        :aria-valuemax="MAX_FLOW_SPLIT"
        tabindex="0"
        @pointerdown="startResizingPanels"
        @keydown="handleSplitKeydown"
        @dblclick="resetSplit"
      ></div>
      <FlowResults
        :workspace="workspace"
        :current-run="currentRun"
        :horizontal-layout="isLayoutHorizontal"
        @toggle-layout="toggleLayout"
      />
    </div>
  </section>
</template>

<style src="../../styles/flows/flow-editor.css"></style>
