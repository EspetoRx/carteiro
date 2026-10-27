<script setup lang="ts">
import { useI18n } from "../../../i18n";
import { PhCopy, PhFilePlus, PhFolderOpen, PhFolderPlus, PhDotsThree, PhPencilSimple, PhScissors, PhTrash } from "@phosphor-icons/vue";
import type { GitFiles } from "../../../composables/git/files/useGitFiles";
import type { FileRow } from "../../../types/git/files";
const { t } = useI18n();
defineProps<{ files: GitFiles; row: FileRow }>();
</script>

<template>
  <div class="git-files-context">
    <button
      class="git-files-context-trigger"
      type="button"
      :title="t('gitFiles.moreActions')"
      :aria-label="t('gitFiles.moreActions')"
      @click.stop="files.selectedPath = row.path; files.contextMenuPath = files.contextMenuPath === row.path ? '' : row.path"
    >
      <PhDotsThree :size="16" />
    </button>
    <div v-if="files.contextMenuPath === row.path" class="git-files-context-menu" @click.stop>
      <template v-if="row.isDirectory">
        <button type="button" @click="files.startCreating('file', row.path)">
          <PhFilePlus :size="15" /> {{ t("gitFiles.newFile") }}
        </button>
        <button type="button" @click="files.startCreating('directory', row.path)">
          <PhFolderPlus :size="15" /> {{ t("gitFiles.newFolder") }}
        </button>
        <div class="git-files-context-divider"></div>
      </template>
      <button type="button" @click="files.copyEntry(row.path, false)">
        <PhCopy :size="15" /> {{ t("gitFiles.copy") }}
      </button>
      <button type="button" @click="files.copyEntry(row.path, true)">
        <PhScissors :size="15" /> {{ t("gitFiles.cut") }}
      </button>
      <button type="button" :disabled="!files.clipboard" @click="files.paste">
        <PhFolderOpen :size="15" /> {{ t("gitFiles.paste") }}
      </button>
      <div class="git-files-context-divider"></div>
      <button type="button" @click="files.renameEntry(row.path)">
        <PhPencilSimple :size="15" /> {{ t("gitFiles.rename") }}
      </button>
      <button class="danger" type="button" @click="files.deleteEntry(row.path)">
        <PhTrash :size="15" /> {{ t("gitFiles.delete") }}
      </button>
    </div>
  </div>
</template>
