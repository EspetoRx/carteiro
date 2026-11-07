<script setup lang="ts">
import type { Flow, FlowRun } from "../../../types/flows/flow";
import { PhExport, PhFloppyDisk, PhX } from "@phosphor-icons/vue";
import { useI18n } from "../../../i18n";

defineProps<{ flow: Flow; isRunning: boolean; currentRun: FlowRun | null }>();
const { t } = useI18n();
const emit = defineEmits<{
  (event: "execute" | "pause-resume" | "stop" | "export" | "save-results" | "clear-results"): void;
}>();
</script>

<template>
  <div class="flow-title-row">
    <input v-model="flow.name" :aria-label="t('flow.runner.name')" />

    <label class="flow-delay-control inline-delay">
      <span>{{ t("flow.runner.globalDelay") }}</span>
      <input
        v-model.number="flow.globalDelayMs"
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
        @click="$emit('execute')"
      >
        {{ t("flow.runner.run") }}
      </button>
      <button
        v-if="isRunning && currentRun?.flowId === flow.id && ['running', 'paused'].includes(currentRun.status)"
        class="flow-secondary-button"
        @click="$emit('pause-resume')"
      >
        {{
          t(
            currentRun?.status === "paused"
              ? "flow.runner.resume"
              : "flow.runner.pause",
          )
        }}
      </button>
      <button
        v-if="isRunning && currentRun?.flowId === flow.id && ['running', 'paused'].includes(currentRun.status)"
        class="flow-secondary-button"
        @click="$emit('stop')"
      >
        {{ t("flow.runner.stop") }}
      </button>
    </div>
    <button
      class="flow-icon-button"
      :aria-label="t('flow.runner.exportFlow')"
      :title="t('flow.runner.exportFlowFile')"
      @click="emit('export')"
    >
      <PhExport :size="16" weight="regular" />
    </button>

    <button
      v-if="currentRun && currentRun.results && currentRun.results.length > 0"
      class="flow-icon-button"
      :aria-label="t('flow.runner.saveResults')"
      :title="t('flow.runner.saveResultsJson')"
      @click="emit('save-results')"
    >
      <PhFloppyDisk :size="16" weight="regular" />
    </button>

    <button
      v-if="currentRun && currentRun.results && currentRun.results.length > 0"
      class="flow-icon-button danger"
      :disabled="isRunning"
      :aria-label="t('flow.runner.clearResults')"
      :title="t('flow.runner.clearResults')"
      @click="$emit('clear-results')"
    >
      <PhX :size="16" weight="regular" />
    </button>
  </div>
</template>
