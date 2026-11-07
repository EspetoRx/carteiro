<script setup lang="ts">
import { computed, ref } from "vue";
import { VueMonacoEditor } from "@guolao/vue-monaco-editor";
import { useCodeEditorTheme } from "../../composables/common/useCodeEditorTheme";
import { join, writeTextFile } from "../../utils/files/fileSystem";
import { useI18n } from "../../i18n";
import type { Tab } from "../../types/app/tab";
import { PhFloppyDisk } from "@phosphor-icons/vue";

const props = defineProps<{ tab: Tab }>();
const { t } = useI18n();
const savedContents = ref(props.tab.markdownEditor?.contents || "");
const saving = ref(false);
const error = ref("");

const { editorTheme, prepareEditorTheme, editorAccessibility } = useCodeEditorTheme();
const isDirty = computed(
  () => props.tab.markdownEditor?.contents !== savedContents.value,
);
const previewHtml = computed(() =>
  renderMarkdownPreview(props.tab.markdownEditor?.contents || ""),
);

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function renderInlineMarkdown(value: string) {
  let html = escapeHtml(value);
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  html = html.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,
    '<a href="$2" target="_blank" rel="noreferrer">$1</a>',
  );
  return html;
}

function renderMarkdownPreview(markdown: string) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: string[] = [];
  let paragraph: string[] = [];
  let listItems: string[] = [];
  let listType = "";
  let codeLines: string[] | null = null;
  let tableRows: string[][] = [];

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push(`<p>${paragraph.map(renderInlineMarkdown).join("<br>")}</p>`);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (listItems.length) {
      blocks.push(`<${listType}>${listItems.join("")}</${listType}>`);
      listItems = [];
      listType = "";
    }
  };
  const flushTable = () => {
    if (tableRows.length) {
      const [header, ...rows] = tableRows;
      const headings = header.map((cell) => `<th>${renderInlineMarkdown(cell)}</th>`).join("");
      const body = rows
        .map((row) => `<tr>${row.map((cell) => `<td>${renderInlineMarkdown(cell)}</td>`).join("")}</tr>`)
        .join("");
      blocks.push(`<table><thead><tr>${headings}</tr></thead><tbody>${body}</tbody></table>`);
      tableRows = [];
    }
  };

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex];
    if (line.trimStart().startsWith("```")) {
      flushParagraph();
      flushList();
      flushTable();
      if (codeLines) {
        blocks.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
        codeLines = null;
      } else {
        codeLines = [];
      }
      continue;
    }
    if (codeLines) {
      codeLines.push(line);
      continue;
    }

    const cells = line.trim().startsWith("|")
      ? line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim())
      : null;
    if (cells && cells.length && cells.every((cell) => /^:?-{3,}:?$/.test(cell))) {
      continue;
    }
    const nextLine = lines[lineIndex + 1];
    const beginsTable = cells && nextLine?.trim().startsWith("|");
    if (cells && (tableRows.length || beginsTable)) {
      flushParagraph();
      flushList();
      tableRows.push(cells);
      continue;
    }

    flushTable();
    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
    const ordered = line.match(/^\s*\d+\.\s+(.+)$/);
    if (heading) {
      flushParagraph();
      flushList();
      const level = heading[1].length;
      blocks.push(`<h${level}>${renderInlineMarkdown(heading[2])}</h${level}>`);
    } else if (/^\s*([-*_])\s*\1\s*\1\s*$/.test(line)) {
      flushParagraph();
      flushList();
      blocks.push("<hr>");
    } else if (unordered || ordered) {
      flushParagraph();
      const nextType = unordered ? "ul" : "ol";
      if (listType && listType !== nextType) flushList();
      listType = nextType;
      listItems.push(`<li>${renderInlineMarkdown((unordered || ordered)![1])}</li>`);
    } else if (line.startsWith(">")) {
      flushParagraph();
      flushList();
      blocks.push(`<blockquote>${renderInlineMarkdown(line.replace(/^>\s?/, ""))}</blockquote>`);
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph();
  flushList();
  flushTable();
  if (codeLines) blocks.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
  return blocks.join("\n");
}

async function saveMarkdown() {
  const markdown = props.tab.markdownEditor;
  if (!markdown || saving.value || !isDirty.value) return;
  saving.value = true;
  error.value = "";
  try {
    await writeTextFile(
      await join(markdown.rootPath, markdown.path),
      markdown.contents,
    );
    savedContents.value = markdown.contents;
  } catch (cause) {
    error.value = String(cause);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <section v-if="tab.markdownEditor" class="markdown-editor-tab">
    <header class="markdown-editor-header">
      <strong>{{ tab.markdownEditor.fileName }}</strong>
      <span v-if="isDirty" class="markdown-editor-dirty">{{ t("markdown.unsaved") }}</span>
      <button
        type="button"
        class="markdown-save-button"
        :disabled="saving || !isDirty"
        @click="saveMarkdown"
      >
        <PhFloppyDisk :size="15" />
        {{ saving ? t("markdown.saving") : t("markdown.save") }}
      </button>
    </header>
    <p v-if="error" class="markdown-editor-error">{{ error }}</p>
    <div class="markdown-editor-content">
      <VueMonacoEditor
        class="markdown-source"
        :value="tab.markdownEditor.contents"
        language="markdown"
        :theme="editorTheme"
        @before-mount="prepareEditorTheme"
        :options="{
          ...editorAccessibility,
          ariaLabel: `${editorAccessibility.ariaLabel}: ${tab.name}`,
          automaticLayout: true,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          wordWrap: 'on',
        }"
        @update:value="tab.markdownEditor.contents = $event || ''"
      />
      <article class="markdown-preview" v-html="previewHtml"></article>
    </div>
  </section>
</template>

<style scoped>
.markdown-editor-tab {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  color: var(--text-primary);
}

.markdown-editor-header {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 38px;
  padding: 0 14px;
  border-bottom: 1px solid var(--border-color);
  font-size: 12px;
}

.markdown-editor-dirty {
  color: var(--text-secondary);
}

.markdown-save-button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-left: auto;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  padding: 5px 8px;
  background: var(--surface-secondary);
  color: var(--text-primary);
  cursor: pointer;
}

.markdown-save-button:disabled {
  cursor: default;
  opacity: 0.5;
}

.markdown-editor-error {
  margin: 8px 14px 0;
  color: var(--error-color, #e66);
  font-size: 12px;
}

.markdown-editor-content {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  min-height: 0;
}

.markdown-source {
  min-width: 0;
  min-height: 0;
  border-right: 1px solid var(--border-color);
}

.markdown-preview {
  overflow: auto;
  min-width: 0;
  padding: 20px 24px;
  line-height: 1.6;
}

.markdown-preview :deep(h1),
.markdown-preview :deep(h2),
.markdown-preview :deep(h3) {
  margin: 1.2em 0 0.5em;
}

.markdown-preview :deep(p) {
  margin: 0.7em 0;
}

.markdown-preview :deep(pre),
.markdown-preview :deep(code) {
  border-radius: 4px;
  background: var(--surface-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.markdown-preview :deep(pre) {
  overflow: auto;
  padding: 12px;
}

.markdown-preview :deep(code) {
  padding: 2px 4px;
}

.markdown-preview :deep(table) {
  width: 100%;
  border-collapse: collapse;
}

.markdown-preview :deep(th),
.markdown-preview :deep(td) {
  border: 1px solid var(--border-color);
  padding: 6px 9px;
  text-align: left;
}

.markdown-preview :deep(blockquote) {
  margin-left: 0;
  border-left: 3px solid var(--border-color);
  padding-left: 12px;
  color: var(--text-secondary);
}
</style>
