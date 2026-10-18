<script setup lang="ts">
import type { FlowStep } from "../../../types/flows/flow";
import { VueMonacoEditor } from "@guolao/vue-monaco-editor";
import { useEnvironmentHighlighting } from "../../../composables/environments/useEnvironmentHighlighting";
import { useCodeEditorTheme } from "../../../composables/common/useCodeEditorTheme";

defineProps<{ step: FlowStep }>();
const emit = defineEmits<{ (event: "change"): void }>();
const { highlightEditor } = useEnvironmentHighlighting();
const { editorTheme, prepareEditorTheme } = useCodeEditorTheme();
const scripts = [
  { key: "preRequestScript", label: "Pre-request" },
  { key: "postRequestScript", label: "Post-response" },
  { key: "testScript", label: "Tests" },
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
  <summary>Scripts</summary>
  <div
    v-for="(script, index) in scripts"
    :key="script.key"
    class="script-editor-group"
    :class="{ 'flow-script-group': index > 0 }"
  >
    <label>{{ script.label }}</label>
    <div class="editor-wrapper flow-script-editor">
      <VueMonacoEditor
        v-model:value="step[script.key]"
        language="javascript"
        :theme="editorTheme"
        :options="editorOptions"
        @mount="highlightEditor"
        @before-mount="prepareEditorTheme"
        @change="emit('change')"
      />
    </div>
  </div>
</details>
</template>
