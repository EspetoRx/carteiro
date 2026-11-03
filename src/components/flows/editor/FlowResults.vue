<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { PhRows } from "@phosphor-icons/vue";
import type { FlowRun } from "../../../types/flows/flow";
import type { Workspace } from "../../../types/workspaces/workspace";
import { useI18n } from "../../../i18n";
import FlowResultCard from "./FlowResultCard.vue";
import ResponseComparison from "../../requests/response/ResponseComparison.vue";
import { filterFlowResults, flowResultReport, flowReportCsv, indexFlowResults, type FlowResultFilters } from "../../../utils/flows/resultAnalysis";
import { save, writeTextFile } from "../../../utils/files/fileSystem";
import { showAppAlert } from "../../../composables/app/useAppAlerts";

const props = defineProps<{
  currentRun: FlowRun | null;
  workspace: Workspace;
  horizontalLayout: boolean;
}>();
const emit = defineEmits<{ (event: "toggle-layout"): void }>();
const { t } = useI18n();
const filters = reactive<FlowResultFilters>({ search: "", outcome: "all", status: "all" });
const comparing = ref(false);
const saving = ref(false);
const enrichedResults = computed(() => indexFlowResults(props.currentRun?.results || []));
const filtered = computed(() => filterFlowResults(enrichedResults.value, props.workspace, filters));
const executions = computed(() => {
  const previous = props.workspace.flows?.find(flow => flow.id === props.currentRun?.flowId)?.previousRun;
  return [props.currentRun, previous].flatMap((run, runIndex) => (run?.results || []).flatMap((result, index) => {
    if (!result.response) return [];
    return [{
      id: `${run?.runId || runIndex}-${index}`,
      label: `${runIndex === 0 ? t("execution.current") : t("execution.baseline")} · ${props.workspace.requests.find(request => request.id === result.requestId)?.name || result.stepId} #${index + 1}`,
      timestamp: 0,
      response: result.response,
      testResult: result.testResult,
      postRequestResult: result.postRequestResult,
    }];
  }));
});
async function exportResults(format: "json" | "csv") {
  if (!props.currentRun || saving.value) return;
  // Capture before the picker opens: running flows can keep appending results.
  const report = flowResultReport(props.currentRun, props.workspace, filtered.value, filters);
  const contents = format === "json" ? JSON.stringify(report, null, 2) : flowReportCsv(report);
  saving.value = true;
  try {
    const path = await save({ title: t("execution.exportResults"), defaultPath: `flow-results.${format}`, filters: [{ name: format.toUpperCase(), extensions: [format] }] });
    if (path) await writeTextFile(path, contents);
  } catch (error) {
    console.error("Unable to export filtered flow results.", error);
    showAppAlert(t("flow.alert.saveResults", { error: error instanceof Error ? error.message : String(error) }));
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="flow-builder-column responses-column">
    <div class="flow-builder-header-row">
      <div class="flow-builder-title">{{ t("flow.runner.responsesAndLogs") }}</div>
      <button v-if="horizontalLayout" class="flow-icon-button flow-layout-toggle" type="button"
        :title="t('flow.layout.switchToVertical')" :aria-label="t('flow.layout.switchToVertical')" :aria-pressed="horizontalLayout" @click="emit('toggle-layout')">
        <PhRows :size="18" aria-hidden="true" />
      </button>
    </div>
    <div class="flow-result-filters">
      <input id="flow-result-search" v-model="filters.search" type="search" data-testid="flow-result-search" :aria-label="t('execution.searchResults')" :placeholder="t('execution.searchResults')" />
      <select id="flow-outcome-filter" v-model="filters.outcome" data-testid="flow-outcome-filter" :aria-label="t('execution.outcome')">
        <option value="all">{{ t("execution.all") }}</option><option value="success">{{ t("execution.success") }}</option>
        <option value="failure">{{ t("execution.failure") }}</option><option value="tests-failed">{{ t("execution.testsFailed") }}</option>
      </select>
      <select id="flow-status-filter" v-model="filters.status" data-testid="flow-status-filter" :aria-label="t('execution.httpStatus')">
        <option value="all">{{ t("execution.httpStatus") }}</option>
        <option v-for="status in ['1', '2', '3', '4', '5']" :key="status" :value="status">{{ status }}xx</option>
        <option value="network">{{ t("execution.noResponse") }}</option>
      </select>
      <span id="flow-result-count" data-testid="flow-result-count" role="status"
        :aria-live="currentRun?.status === 'running' ? 'off' : 'polite'">{{ filtered.length }} / {{ enrichedResults.length }}</span>
      <button id="flow-export-json" type="button" :disabled="!currentRun || saving" data-testid="flow-export-json" @click="exportResults('json')">{{ t("execution.exportResults") }} JSON</button>
      <button id="flow-export-csv" type="button" :disabled="!currentRun || saving" data-testid="flow-export-csv" @click="exportResults('csv')">{{ t("execution.exportResults") }} CSV</button>
      <button id="flow-compare" type="button" :disabled="executions.length < 2" :aria-pressed="comparing" data-testid="flow-compare" @click="comparing = !comparing">{{ t(comparing ? "execution.closeCompare" : "execution.compare") }}</button>
    </div>
    <ResponseComparison v-if="comparing" :executions="executions" />
    <div v-else class="force-visible-list response-output-container">
      <div v-if="!enrichedResults.length" class="flows-empty">{{ t("flow.runner.emptyResults") }}</div>
      <div v-else-if="!filtered.length" class="flows-empty">{{ t("execution.noResults") }}</div>
      <FlowResultCard v-for="result in filtered" :key="`${currentRun?.runId}-${result.resultIndex}`"
        :result="result" :request="workspace.requests.find(request => request.id === result.requestId)" />
    </div>
  </div>
</template>

<style>
.flow-result-filters { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 8px; border-bottom: 1px solid var(--border-color); }
.flow-result-filters input, .flow-result-filters select, .flow-result-filters button { max-width: 100%; background: var(--bg-card); color: var(--text-main); border: 1px solid var(--border-color); border-radius: 4px; padding: 5px; font-size: 11px; }
.flow-result-filters input { flex: 1; min-width: 100px; }
.flow-test-review { margin: 8px 0; overflow-wrap: anywhere; }
.flow-test-review .failed { color: var(--error-color, #e06c75); }
.flow-test-review ul { padding-left: 20px; }
.flow-result-headers { overflow: auto; max-height: 180px; }
.flow-result-headers td, .flow-result-headers th { text-align: left; padding: 4px; overflow-wrap: anywhere; }
</style>
