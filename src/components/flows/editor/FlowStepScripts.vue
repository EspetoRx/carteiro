<script setup lang="ts">
import type { FlowStep } from "../../../types/flows/flow";
import { VueMonacoEditor } from "@guolao/vue-monaco-editor";
import { useEnvironmentHighlighting } from "../../../composables/environments/useEnvironmentHighlighting";
import { useCodeEditorTheme } from "../../../composables/common/useCodeEditorTheme";
import { useI18n } from "../../../i18n";

defineProps<{ step: FlowStep }>();
const emit = defineEmits<{ (event: "change"): void }>();
const { t } = useI18n();
const { highlightEditor } = useEnvironmentHighlighting();
const { editorTheme, prepareEditorTheme, editorAccessibility } = useCodeEditorTheme();
const scripts = [
  { key: "preRequestScript", label: "flow.runner.preRequest" },
  { key: "postRequestScript", label: "flow.runner.postResponse" },
  { key: "testScript", label: "flow.runner.tests" },
] as const;
const editorOptions = {
  automaticLayout: true,
  minimap: { enabled: false },
  fontSize: 12,
  lineNumbers: "on",
  scrollBeyondLastLine: false,
  tabSize: 2,
  insertSpaces: true,
  wordWrap: "on",
} as const;
</script>

<template>
<details class="flow-step-scripts">
  <summary>{{ t("flow.runner.scripts") }}</summary>
  <div
    v-for="(script, index) in scripts"
    :key="script.key"
    class="script-editor-group"
    :class="{ 'flow-script-group': index > 0 }"
  >
    <label>{{ t(script.label) }}</label>
    <div class="editor-wrapper flow-script-editor">
      <VueMonacoEditor
        v-model:value="step[script.key]"
        language="javascript"
        :theme="editorTheme"
        :options="{ ...editorOptions, ...editorAccessibility, ariaLabel: t(script.label) }"
        @mount="highlightEditor"
        @before-mount="prepareEditorTheme"
        @change="emit('change')"
      />
    </div>
  </div>
</details>
</template>
