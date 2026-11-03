<script setup lang="ts">
import { computed } from "vue";
import { VueMonacoDiffEditor } from "@guolao/vue-monaco-editor";
import { useCodeEditorTheme } from "../../composables/common/useCodeEditorTheme";
import type { Tab } from "../../types/app/tab";
import { useI18n } from "../../i18n";

const props = defineProps<{ tab: Tab }>();
const emit = defineEmits<{ (event: "toggle-layout"): void }>();
const { t } = useI18n();

const { editorTheme, prepareEditorTheme, editorAccessibility } = useCodeEditorTheme();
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
      <div v-if="tab.gitDiff?.historyCommit" class="git-diff-commit-info">
        <div class="git-diff-commit-range">
          <span>{{ t("git.diffFromCommit") }}</span>
          <code>{{ tab.gitDiff.historyCommit.parentHash || t("git.diffInitialCommit") }}</code>
          <span aria-hidden="true">→</span>
          <span>{{ t("git.diffToCommit") }}</span>
          <code>{{ tab.gitDiff.historyCommit.commitHash }}</code>
        </div>
        <strong>{{ tab.gitDiff.historyCommit.subject }}</strong>
        <span>
          {{ tab.gitDiff.historyCommit.author }}
          <template v-if="tab.gitDiff.historyCommit.email"> &lt;{{ tab.gitDiff.historyCommit.email }}&gt;</template>
          · {{ new Date(tab.gitDiff.historyCommit.date).toLocaleString() }}
        </span>
      </div>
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
      :theme="editorTheme"
      @before-mount="prepareEditorTheme"
      :options="{
        ...editorAccessibility,
        ariaLabel: `${editorAccessibility.ariaLabel}: ${tab.name}`,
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

<style scoped src="../../styles/git/git-diff-tab.css"></style>
