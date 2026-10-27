<script setup lang="ts">
import { useI18n } from "../../i18n";
import { PhArrowClockwise, PhFilePlus, PhFolderPlus } from "@phosphor-icons/vue";
import type { GitFilesProps, GitFilesEmit } from "../../types/git/files";
import { useGitFiles } from "../../composables/git/files/useGitFiles";
import GitFileDraftRow from "./files/GitFileDraftRow.vue";
import GitFileEntry from "./files/GitFileEntry.vue";

const props = defineProps<GitFilesProps>();
const emit = defineEmits<GitFilesEmit>();
const { t } = useI18n();
const files = useGitFiles(props, emit);
</script>

<template>
  <section
    id="git-files-left-panel"
    class="git-files-panel"
    :aria-label="t('gitFiles.title')"
  >
    <header class="git-files-header">
      <div class="git-files-title">
        <h2>{{ t("gitFiles.title") }}</h2>
        <p>{{ workspace?.name }}</p>
      </div>
      <div class="git-files-header-actions">
        <button type="button" :title="t('gitFiles.newFile')" @click="files.startCreating('file')">
          <PhFilePlus :size="16" />
        </button>
        <button type="button" :title="t('gitFiles.newFolder')" @click="files.startCreating('directory')">
          <PhFolderPlus :size="16" />
        </button>
        <button type="button" :title="t('git.refresh')" :disabled="files.loading" @click="files.refresh">
          <PhArrowClockwise :size="16" />
        </button>
      </div>
    </header>
    <p v-if="files.error" class="git-files-error">{{ files.error }}</p>
    <div class="git-files-tree">
      <template v-for="row in files.treeRows" :key="row.path">
        <GitFileDraftRow v-if="row.kind === 'create' || files.renamingPath === row.path" :files="files" :row="row" />
        <GitFileEntry v-else :files="files" :row="row" :active-file-path="activeFilePath" />
      </template>
      <p v-if="!files.treeRows.length && !files.loading" class="git-files-empty">{{ t("gitFiles.empty") }}</p>
    </div>
    <footer class="git-files-footer">
      <p class="git-files-hint">{{ t("gitFiles.doubleClickHint") }}</p>
      <p v-if="files.clipboard" class="git-files-clipboard">
        {{ files.clipboard.cut ? t("gitFiles.cutLabel") : t("gitFiles.copiedLabel") }}: {{ files.clipboard.path }}
      </p>
    </footer>
  </section>
</template>

<style src="../../styles/git/git-files-panel.css"></style>
