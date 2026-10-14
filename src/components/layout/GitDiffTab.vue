<script setup lang="ts">
import { computed } from "vue";
import { VueMonacoDiffEditor } from "@guolao/vue-monaco-editor";
import type { Tab } from "../../types/tab";
import { useI18n } from "../../i18n";

const props = defineProps<{ tab: Tab }>();
const emit = defineEmits<{ (event: "toggle-layout"): void }>();
const { t } = useI18n();

const theme = computed(() =>
  document.documentElement.dataset.theme === "light" ? "vs" : "vs-dark",
);
const language = computed(() => {
  const extension = props.tab.gitDiff?.path.split(".").pop()?.toLowerCase();
  const languages: Record<string, string> = {
    c: "c",
    cpp: "cpp",
    css: "css",
    go: "go",
    html: "html",
    js: "javascript",
    json: "json",
    jsx: "javascript",
    md: "markdown",
    py: "python",
    rs: "rust",
    sh: "shell",
    sql: "sql",
    toml: "ini",
    ts: "typescript",
    tsx: "typescript",
    vue: "html",
    xml: "xml",
    yaml: "yaml",
    yml: "yaml",
  };
  return languages[extension || ""] || "plaintext";
});
</script>

<template>
  <section class="git-diff-tab">
    <header class="git-diff-header">
      <strong>GIT Diff</strong>
      <code>{{ tab.gitDiff?.path }}</code>
      <button
        class="git-diff-layout-toggle"
        type="button"
        :title="t(tab.gitDiff?.sideBySide ? 'git.diffInline' : 'git.diffSideBySide')"
        :aria-label="t(tab.gitDiff?.sideBySide ? 'git.diffInline' : 'git.diffSideBySide')"
        :aria-pressed="tab.gitDiff?.sideBySide"
        @click="emit('toggle-layout')"
      >
        {{ tab.gitDiff?.sideBySide ? "↔" : "↕" }}
      </button>
    </header>
    <VueMonacoDiffEditor
      v-if="tab.gitDiff"
      class="git-diff-editor"
      :original="tab.gitDiff.original"
      :modified="tab.gitDiff.modified"
      :language="language"
      :theme="theme"
      :options="{
        readOnly: true,
        originalEditable: false,
        renderSideBySide: tab.gitDiff.sideBySide,
        automaticLayout: true,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
      }"
    />
  </section>
</template>

<style scoped>
.git-diff-tab {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
}

.git-diff-header {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 38px;
  padding: 0 14px;
  border-bottom: 1px solid var(--border-color);
  color: var(--text-primary);
  font-size: 12px;
}

.git-diff-header code {
  overflow: hidden;
  color: var(--text-secondary);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.git-diff-layout-toggle {
  display: grid;
  place-items: center;
  width: 28px;
  height: 26px;
  margin-left: auto;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  background: var(--surface-secondary);
  color: var(--text-primary);
  cursor: pointer;
  font-size: 16px;
}

.git-diff-editor {
  flex: 1;
  min-height: 0;
}
</style>
