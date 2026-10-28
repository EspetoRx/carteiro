<script setup lang="ts">
import { computed } from "vue";
import { PhRows } from "@phosphor-icons/vue";
import type { FlowRun } from "../../../types/flows/flow";
import type { Workspace } from "../../../types/workspaces/workspace";
import { useI18n } from "../../../i18n";
import FlowResultCard from "./FlowResultCard.vue";

const props = defineProps<{
  currentRun: FlowRun | null;
  workspace: Workspace;
  horizontalLayout: boolean;
}>();
const emit = defineEmits<{ (event: "toggle-layout"): void }>();
const { t } = useI18n();
const enrichedResults = computed(() => {
  const counts: Record<string, number> = {};
  return (props.currentRun?.results || []).map(result => {
    counts[result.stepId] = (counts[result.stepId] || 0) + 1;
    return { ...result, repeatIndex: counts[result.stepId] };
  });
});
</script>

<template>
  <div class="flow-builder-column responses-column">
    <div class="flow-builder-header-row">
      <div class="flow-builder-title">
        {{ t("flow.runner.responsesAndLogs") }}
      </div>
      <button
        v-if="horizontalLayout"
        class="flow-icon-button flow-layout-toggle"
        type="button"
        :title="t('flow.layout.switchToVertical')"
        :aria-label="t('flow.layout.switchToVertical')"
        :aria-pressed="horizontalLayout"
        @click="emit('toggle-layout')"
      >
        <PhRows :size="18" aria-hidden="true" />
      </button>
    </div>
    <div class="force-visible-list response-output-container">
      <div
        v-if="
          !currentRun ||
          !currentRun.results ||
          currentRun.results.length === 0
        "
        class="flows-empty"
      >
        {{ t("flow.runner.emptyResults") }}
      </div>

      <FlowResultCard
        v-for="result in enrichedResults"
        :key="result.stepId + '-' + result.repeatIndex + '-' + (result.durationMs || 0)"
        :result="result"
        :request="workspace.requests.find(request => request.id === result.requestId)"
      />
    </div>
  </div>
</template>
