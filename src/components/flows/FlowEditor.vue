<script setup lang="ts">
import { watch } from "vue";
import type { Flow, FlowStep, FlowRun } from "../../types/flows/flow";
import type { Workspace } from "../../types/workspaces/workspace";
import { VueDraggableNext as Draggable } from "vue-draggable-next";
import { PhPlus } from "@phosphor-icons/vue";
import { useFlowRunner } from "../../composables/flows/useFlowRunner";
import { useFlowSteps, type FlowRequest } from "../../composables/flows/editor/useFlowSteps";
import { useFlowFiles } from "../../composables/flows/editor/useFlowFiles";
import FlowToolbar from "./editor/FlowToolbar.vue";
import FlowStepCard from "./editor/FlowStepCard.vue";
import FlowResults from "./editor/FlowResults.vue";

const props = defineProps<{
  flow: Flow;
  workspace: Workspace;
  isRunning: boolean;
  currentRun: FlowRun | null;
  availableRequests: FlowRequest[];
}>();
const emit = defineEmits<{
  (event: "execute" | "pause-resume" | "stop" | "export" | "save-results" | "clear-results" | "delete"): void;
  (event: "update:steps", steps: FlowStep[]): void;
}>();
const {
  draggableSteps, isDragging, enhancedAvailableRequests, handleDragStart, handleDragEnd,
  handleRequestChange, updateStepControls, normalizeStepControls, addStep, removeStep, duplicateStep,
} = useFlowSteps(props, steps => emit("update:steps", steps));
const { handleSaveResultsCustom, handleExportFlowCustom } = useFlowFiles(props);
const { setRun } = useFlowRunner();
watch(() => props.flow, flow => setRun(flow.lastRun || null), { immediate: true, deep: true });
</script>

<template>
  <section
    :id="`flow-editor-${flow.id}`"
    role="region"
    :aria-label="flow.name"
    class="flow-editor"
    :class="{ 'flows-shell--dragging': isDragging }"
  >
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
    <div class="flow-builder-container">
      <div class="flow-builder-column">
        <div class="flow-builder-header-row">
          <div class="flow-builder-title">
            Flow Steps ({{ draggableSteps.length || 0 }})
          </div>
          <button class="flow-action-button" title="Add Step" @click="addStep">
            <PhPlus :size="14" weight="regular" />
            Add Step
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
            No steps added yet. Click "+ Add Step" to build your flow.
          </div>
        </Draggable>
      </div>
      <FlowResults :workspace="workspace" :current-run="currentRun" />
    </div>
  </section>
</template>

<style src="../../styles/flows/flow-editor.css"></style>
