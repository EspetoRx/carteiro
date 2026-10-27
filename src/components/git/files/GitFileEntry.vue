<script setup lang="ts">
import { useI18n } from "../../../i18n";
import { PhCaretDown, PhCaretRight, PhFile, PhFolderOpen, PhFolderSimple } from "@phosphor-icons/vue";
import type { GitFiles } from "../../../composables/git/files/useGitFiles";
import type { FileRow } from "../../../types/git/files";
const { t } = useI18n();
import GitFileContextMenu from "./GitFileContextMenu.vue";
defineProps<{ files: GitFiles; row: FileRow; activeFilePath?: string }>();
</script>

<template>
  <div
    class="git-files-entry"
    :class="{
      selected: files.selectedPath === row.path,
      open: !row.isDirectory && files.openFilePaths.has(row.path),
      'active-document': !row.isDirectory && activeFilePath === row.path,
      cut: files.clipboard?.cut && files.clipboard.path === row.path,
    }"
    :style="{ paddingLeft: `${4 + row.depth * 14}px` }"
    :title="row.path"
    :aria-current="files.selectedPath === row.path ? 'true' : undefined"
    @click="files.selectEntry(row)"
    @dblclick="row.isDirectory ? files.toggleDirectory(row.path) : files.openFile(row)"
  >
    <button
      v-if="row.isDirectory"
      class="git-files-expander"
      type="button"
      :aria-label="files.expandedPaths.has(row.path) ? t('gitFiles.collapse') : t('gitFiles.expand')"
      @click.stop="files.toggleDirectory(row.path)"
    >
      <PhCaretDown v-if="files.expandedPaths.has(row.path)" :size="13" />
      <PhCaretRight v-else :size="13" />
    </button>
    <span v-else class="git-files-expander-spacer"></span>
    <PhFolderOpen v-if="row.isDirectory && files.expandedPaths.has(row.path)" :size="15" />
    <PhFolderSimple v-else-if="row.isDirectory" :size="15" />
    <PhFile v-else :size="15" />
    <span class="git-files-entry-name">{{ row.label }}</span>
    <span
      v-if="!row.isDirectory && files.openFilePaths.has(row.path)"
      class="git-files-open-indicator"
      :class="{ active: activeFilePath === row.path }"
      aria-hidden="true"
    ></span>
    <GitFileContextMenu :files="files" :row="row" />
  </div>
</template>
