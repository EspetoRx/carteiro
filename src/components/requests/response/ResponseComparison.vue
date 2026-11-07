<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { VueMonacoDiffEditor } from "@guolao/vue-monaco-editor";
import type { ResponseExecution } from "../../../types/requests/execution";
import { compareResponses, comparisonBody } from "../../../utils/requests/responseComparison";
import { useCodeEditorTheme } from "../../../composables/common/useCodeEditorTheme";
import { useI18n } from "../../../i18n";

const props = defineProps<{ executions: ResponseExecution[]; initialId?: string }>();
const { t } = useI18n();
const { editorTheme, prepareEditorTheme, editorAccessibility } = useCodeEditorTheme();
let diffEditor: { setModel(model: null): void } | null = null;
function onDiffMount(editor: { setModel(model: null): void }) {
  diffEditor = editor;
}
onBeforeUnmount(() => diffEditor?.setModel(null));
const leftId = ref("");
const rightId = ref("");
const inline = ref(false);
const changedOnly = ref(true);
watch(() => props.executions.map(item => item.id), ids => {
  if (!ids.includes(rightId.value)) rightId.value = ids.includes(props.initialId || "") ? props.initialId! : ids[0] || "";
  if (!ids.includes(leftId.value)) leftId.value = ids.find(id => id !== rightId.value) || rightId.value;
}, { immediate: true });
const before = computed(() => props.executions.find(item => item.id === leftId.value));
const after = computed(() => props.executions.find(item => item.id === rightId.value));
const difference = computed(() => before.value && after.value ? compareResponses(before.value.response, after.value.response) : null);
const headers = computed(() => difference.value?.headers.filter(item => !changedOnly.value || item.kind !== "equal") || []);
const label = (execution: ResponseExecution) => `${execution.label}${execution.timestamp ? ` · ${new Date(execution.timestamp).toLocaleString()}` : ""} · ${execution.response.status}`;
</script>

<template>
  <section class="response-comparison" :aria-label="t('execution.compare')">
    <div class="comparison-selectors">
      <label>{{ t("execution.baseline") }}
        <select v-model="leftId" data-testid="comparison-baseline">
          <option v-for="item in executions" :key="item.id" :value="item.id">{{ label(item) }}</option>
        </select>
      </label>
      <label>{{ t("execution.current") }}
        <select v-model="rightId" data-testid="comparison-current">
          <option v-for="item in executions" :key="item.id" :value="item.id">{{ label(item) }}</option>
        </select>
      </label>
      <button type="button" :aria-pressed="inline" @click="inline = !inline">{{ t(inline ? "execution.sideBySide" : "execution.inline") }}</button>
    </div>
    <p class="comparison-retention">{{ t("execution.retention") }}</p>
    <template v-if="before && after && difference">
      <div class="comparison-status" :class="{ 'diff-changed': difference.statusChanged }" data-testid="comparison-status">
        Status: {{ before.response.status }} {{ before.response.status_text }} → {{ after.response.status }} {{ after.response.status_text }}
        · {{ before.response.elapsed_ms }} ms → {{ after.response.elapsed_ms }} ms
      </div>
      <details class="comparison-headers" open>
        <summary>Headers ({{ difference.headers.filter(item => item.kind !== "equal").length }})</summary>
        <label><input v-model="changedOnly" type="checkbox" /> {{ t("execution.changedOnly") }}</label>
        <table>
          <thead><tr><th>Header</th><th>{{ t("execution.baseline") }}</th><th>{{ t("execution.current") }}</th><th>{{ t("execution.change") }}</th></tr></thead>
          <tbody><tr v-for="header in headers" :key="header.name" :class="`diff-${header.kind}`">
            <th scope="row">{{ header.name }}</th><td>{{ header.before ?? "—" }}</td><td>{{ header.after ?? "—" }}</td><td>{{ t(`execution.${header.kind}`) }}</td>
          </tr></tbody>
        </table>
      </details>
      <strong class="comparison-body-summary" :class="{ 'diff-changed': difference.bodyChanged }">
        Body: {{ t(difference.bodyChanged ? "execution.changed" : "execution.equal") }}
      </strong>
      <p v-if="difference.binary">{{ t("execution.binary") }}</p>
      <VueMonacoDiffEditor v-else class="comparison-diff" :original="comparisonBody(before.response)" :modified="comparisonBody(after.response)"
        :theme="editorTheme" @before-mount="prepareEditorTheme" @mount="onDiffMount"
        :options="{ ...editorAccessibility, readOnly: true, originalEditable: false, renderSideBySide: !inline, automaticLayout: true, minimap: { enabled: false }, scrollBeyondLastLine: false }" />
    </template>
    <p v-else>{{ t("execution.noComparisons") }}</p>
  </section>
</template>
