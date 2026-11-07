<script setup lang="ts">
import { computed } from "vue";
import type { FlowStep, FlowRun } from "../../../types/flows/flow";
import type { FlowRequest } from "../../../composables/flows/editor/useFlowSteps";
import { PhCopy, PhDotsSixVertical, PhTrash } from "@phosphor-icons/vue";
import { useI18n } from "../../../i18n";
import FlowStepScripts from "./FlowStepScripts.vue";

const props = defineProps<{
  step: FlowStep;
  index: number;
  requests: FlowRequest[];
  currentRun: FlowRun | null;
}>();
const emit = defineEmits<{
  (event: "change" | "normalize" | "request-change" | "duplicate" | "remove"): void;
}>();
const { t } = useI18n();
const request = computed(() => props.requests.find(request => request.id === props.step.requestId));
const stepClasses = computed(() => {
  const results = props.currentRun?.results;
  return {
    running: props.currentRun?.currentStepId === props.step.id,
    failed: results?.find(result => result.stepId === props.step.id)?.error,
    "step-success-highlight": results?.some(result =>
      result.stepId === props.step.id && result.response &&
      result.response.status >= 200 && result.response.status < 300 && !result.error),
    "step-error-highlight": results?.some(result =>
      result.stepId === props.step.id &&
      (result.error || (result.response && result.response.status >= 400))),
  };
});
</script>

<template>
  <div
    class="flow-step"
    :class="stepClasses"
  >
    <div class="flow-step-header">
      <span
        class="step-drag-handle"
        :title="t('flow.runner.dragToReorder')"
      >
        <PhDotsSixVertical :size="16" weight="regular" />
      </span>
      <span class="step-index">#{{ index + 1 }}</span>
      <span
        v-if="request"
        class="flow-method-badge"
        :class="(request?.method || 'GET').toLowerCase()"
      >
        {{ request?.method || "GET" }}
      </span>
      <select
        v-model="step.requestId"
        class="flow-request-select"
        @mousedown.stop
        @click.stop
        @change="emit('request-change')"
      >
        <option
          v-for="req in requests"
          :key="req.id"
          :value="req.id"
        >
          [{{ req.method || "GET" }}]
          {{ req.folderPath || `/${req.name}` }}
        </option>
      </select>
      <button
        class="flow-step-action"
        :aria-label="t('flow.runner.duplicateStep')"
        :title="t('flow.runner.duplicateStep')"
        @click="emit('duplicate')"
      >
        <PhCopy :size="14" weight="regular" />
      </button>
      <button
        class="flow-step-action danger"
        :aria-label="t('flow.runner.removeStep')"
        :title="t('flow.runner.removeStep')"
        @click="emit('remove')"
      >
        <PhTrash :size="14" weight="regular" />
      </button>
    </div>

    <div class="step-controls-row">
      <label class="flow-delay-control step-delay">
        <span>{{ t("flow.runner.preDelay") }}</span>
        <input
          v-model.number="step.delayMs"
          type="number"
          min="0"
          step="100"
          @input="emit('change')"
          @change="emit('normalize')"
        />
        <span>ms</span>
      </label>

      <label class="flow-delay-control step-repeat">
        <span>{{ t("flow.runner.repeat") }}</span>
        <input
          v-model.number="step.repeat"
          type="number"
          min="1"
          step="1"
          placeholder="1"
          @input="emit('change')"
          @change="emit('normalize')"
        />
      </label>
    </div>

    <FlowStepScripts :step="step" @change="emit('change')" />
  </div>
</template>
