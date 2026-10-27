<script setup lang="ts">
import { computed } from "vue";
import type { FlowRun } from "../../../types/flows/flow";
import type { Workspace } from "../../../types/workspaces/workspace";
import FlowResultCard from "./FlowResultCard.vue";

const props = defineProps<{ currentRun: FlowRun | null; workspace: Workspace }>();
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
      <div class="flow-builder-title">Execution Responses &amp; Logs</div>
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
        Run the flow to inspect execution responses here.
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
