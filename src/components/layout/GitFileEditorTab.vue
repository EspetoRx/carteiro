<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from "vue";
import { VueMonacoEditor } from "@guolao/vue-monaco-editor";
import { useCodeEditorTheme } from "../../composables/useCodeEditorTheme";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../i18n";
import type { Tab } from "../../types/tab";

const props = defineProps<{ tab: Tab }>();
const emit = defineEmits<{
  (event: "saved", payload: { workspaceId: string; path: string }): void;
}>();
const { t } = useI18n();
const savedContents = ref(props.tab.gitFileEditor?.contents || "");
const saving = ref(false);
const error = ref("");
let saveTimer: ReturnType<typeof setTimeout> | undefined;

const { editorTheme, prepareEditorTheme } = useCodeEditorTheme();
const isReadOnly = computed(() => Boolean(props.tab.gitFileEditor?.readOnly));
const language = computed(() => {
  const extension = props.tab.gitFileEditor?.path.split(".").pop()?.toLowerCase();
  const languages: Record<string, string> = {
    c: "c", cpp: "cpp", css: "css", go: "go", html: "html", js: "javascript",
    json: "json", jsx: "javascript", md: "markdown", py: "python", rs: "rust",
    sh: "shell", sql: "sql", toml: "ini", ts: "typescript", tsx: "typescript",
    vue: "html", xml: "xml", yaml: "yaml", yml: "yaml",
  };
  return languages[extension || ""] || "plaintext";
});
const dirty = computed(
  () =>
    !isReadOnly.value &&
    props.tab.gitFileEditor?.contents !== savedContents.value,
);

async function saveFile() {
  const editor = props.tab.gitFileEditor;
  if (!editor || editor.readOnly || !dirty.value || saving.value) return;
  saving.value = true;
  error.value = "";
  const content = editor.contents;
  try {
    await invoke("git_workspace_write_file", {
      rootPath: editor.rootPath,
      relativePath: editor.path,
      content,
    });
    savedContents.value = content;
    emit("saved", { workspaceId: editor.workspaceId, path: editor.path });
  } catch (cause) {
    error.value = String(cause);
  } finally {
    saving.value = false;
    if (dirty.value && !error.value) scheduleSave();
  }
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => void saveFile(), 450);
}

watch(
  () => props.tab.gitFileEditor?.contents,
  (content) => {
    if (
      !isReadOnly.value &&
      content !== undefined &&
      content !== savedContents.value
    ) {
      error.value = "";
      scheduleSave();
    }
  },
);

onUnmounted(() => {
  if (saveTimer) clearTimeout(saveTimer);
  if (dirty.value) void saveFile();
});
</script>

<template>
  <section v-if="tab.gitFileEditor" class="git-file-editor-tab">
    <header class="git-file-editor-header">
      <strong>{{ tab.gitFileEditor.path }}</strong>
      <span v-if="error" class="git-file-editor-error">{{ error }}</span>
      <span v-else-if="isReadOnly" class="git-file-editor-saving">{{ t("gitFiles.readOnly") }}</span>
      <span v-else-if="saving" class="git-file-editor-saving">{{ t("gitFiles.saving") }}</span>
      <span v-else-if="dirty" class="git-file-editor-saving">{{ t("gitFiles.pendingSave") }}</span>
      <span v-else class="git-file-editor-saving">{{ t("gitFiles.saved") }}</span>
    </header>
    <VueMonacoEditor
      class="git-file-editor"
      v-model:value="tab.gitFileEditor.contents"
      :language="language"
      :theme="editorTheme"
      @before-mount="prepareEditorTheme"
      :options="{
        automaticLayout: true,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        wordWrap: 'on',
        readOnly: isReadOnly,
      }"
    />
  </section>
</template>

<style scoped>
.git-file-editor-tab { display:flex; flex-direction:column; width:100%; height:100%; min-height:0; }
.git-file-editor-header { display:flex; align-items:center; gap:12px; min-height:38px; padding:0 14px; border-bottom:1px solid var(--border-color); color:var(--text-primary); font-size:12px; }
.git-file-editor-header strong { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.git-file-editor-saving { margin-left:auto; color:var(--text-secondary); }
.git-file-editor-error { overflow:hidden; margin-left:auto; color:var(--error-color,#e66); text-overflow:ellipsis; white-space:nowrap; }
.git-file-editor { flex:1; min-height:0; }
</style>
