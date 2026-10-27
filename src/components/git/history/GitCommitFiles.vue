<script setup lang="ts">
import { useI18n } from "../../../i18n";
import { PhMagnifyingGlass, PhFile, PhFolder, PhArrowSquareOut, PhClockCounterClockwise } from "@phosphor-icons/vue";
import type { GitHistory } from "../../../composables/git/history/useGitHistory";
const { t } = useI18n();
defineProps<{ history: GitHistory }>();
const emit = defineEmits<{ (event: "open-file-history", path: string): void }>();
function changePercent(additions: number, deletions: number) {
  const total = additions + deletions;
  return total ? { additions: `${(additions / total) * 100}%`, deletions: `${(deletions / total) * 100}%` } : { additions: "0%", deletions: "0%" };
}
</script>

<template>
  <section v-if="!history.isFileHistory" class="git-history-files">
    <div class="git-history-files-heading">
      <h3>{{ t("git.historyChangedFiles") }}</h3>
      <span class="git-history-total-stats">
        {{ history.changedFiles.length }} · <span>+{{ history.commitTotals.additions }}</span> /
        <span>−{{ history.commitTotals.deletions }}</span>
      </span>
      <label class="git-history-file-search">
        <PhMagnifyingGlass :size="14" aria-hidden="true" />
        <input
          v-model="history.fileSearch"
          type="search"
          :placeholder="t('git.historySearchFiles')"
          :aria-label="t('git.historySearchFiles')"
        />
      </label>
    </div>
    <p v-if="history.isFilesLoading" class="git-history-empty">{{ t("git.historyLoadingFiles") }}</p>
    <p v-else-if="!history.filteredFiles.length" class="git-history-empty">
      {{ history.changedFiles.length ? t("git.historyNoFilesMatch") : t("git.historyNoChangedFiles") }}
    </p>
    <div v-else class="git-history-directory-list">
      <section v-for="directory in history.directories" :key="directory.path" class="git-history-directory">
        <button
          type="button"
          class="git-history-directory-heading"
          :aria-expanded="history.expandedDirectories.has(directory.path)"
          @click="history.toggleDirectory(directory.path)"
        >
          <PhFolder :size="15" aria-hidden="true" />
          <strong>{{ directory.path }}</strong>
          <span>{{ directory.files.length }} {{ t("git.historyFilesUnit") }}</span>
          <div class="git-history-change-meter" :aria-label="`${directory.additions} additions, ${directory.deletions} deletions`">
            <span class="git-history-addition-meter" :style="{ width: changePercent(directory.additions, directory.deletions).additions }"></span>
            <span class="git-history-deletion-meter" :style="{ width: changePercent(directory.additions, directory.deletions).deletions }"></span>
          </div>
          <small><span>+{{ directory.additions }}</span> / <span>−{{ directory.deletions }}</span></small>
        </button>
        <div v-if="history.expandedDirectories.has(directory.path)" class="git-history-file-list">
          <article v-for="file in directory.files" :key="file.path" class="git-history-file">
            <PhFile :size="14" aria-hidden="true" />
            <span class="git-history-file-path" :title="file.path">{{ file.path.slice(directory.path === "." ? 0 : directory.path.length + 1) }}</span>
            <div class="git-history-change-meter" :aria-label="`${file.additions} additions, ${file.deletions} deletions`">
              <span class="git-history-addition-meter" :style="{ width: changePercent(file.additions, file.deletions).additions }"></span>
              <span class="git-history-deletion-meter" :style="{ width: changePercent(file.additions, file.deletions).deletions }"></span>
            </div>
            <small><span>+{{ file.additions }}</span> / <span>−{{ file.deletions }}</span></small>
            <button
              type="button"
              class="git-history-file-action"
              :title="t('git.historyViewFileDiff')"
              :aria-label="t('git.historyViewFileDiff')"
              @click="history.selectedCommit && history.openFileDiff(history.selectedCommit, file.path)"
            ><PhArrowSquareOut :size="15" /></button>
            <button
              type="button"
              class="git-history-file-action"
              :title="t('git.fileHistory')"
              :aria-label="t('git.fileHistory')"
              @click="emit('open-file-history', file.path)"
            ><PhClockCounterClockwise :size="15" /></button>
          </article>
        </div>
      </section>
    </div>
  </section>
</template>
