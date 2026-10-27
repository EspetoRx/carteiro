<script setup lang="ts">
import type { Flow, FlowRun } from "../../../types/flows/flow";
import { PhExport, PhFloppyDisk, PhX } from "@phosphor-icons/vue";

defineProps<{ flow: Flow; isRunning: boolean; currentRun: FlowRun | null }>();
const emit = defineEmits<{
  (event: "execute" | "pause-resume" | "stop" | "export" | "save-results" | "clear-results"): void;
}>();
</script>

<template>
  <div class="flow-title-row">
    <input v-model="flow.name" aria-label="Flow name" />

    <label class="flow-delay-control inline-delay">
      <span>Global delay</span>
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
        Run flow
      </button>
      <button
        v-if="isRunning"
        class="flow-secondary-button"
        @click="$emit('pause-resume')"
      >
        {{ currentRun?.status === "paused" ? "Resume" : "Hold" }}
      </button>
      <button
        v-if="isRunning"
        class="flow-secondary-button"
        @click="$emit('stop')"
      >
        Stop
      </button>
    </div>
    <button
      class="flow-icon-button"
      aria-label="Export flow"
      title="Export Flow as .clow"
      @click="emit('export')"
    >
      <PhExport :size="16" weight="regular" />
    </button>

    <button
      v-if="currentRun && currentRun.results && currentRun.results.length > 0"
      class="flow-icon-button"
      aria-label="Save flow results"
      title="Save results as JSON"
      @click="emit('save-results')"
    >
      <PhFloppyDisk :size="16" weight="regular" />
    </button>

    <button
      v-if="currentRun && currentRun.results && currentRun.results.length > 0"
      class="flow-icon-button danger"
      aria-label="Clear run results"
      title="Clear run results"
      @click="$emit('clear-results')"
    >
      <PhX :size="16" weight="regular" />
    </button>
  </div>
</template>
