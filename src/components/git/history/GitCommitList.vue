<script setup lang="ts">
import { useI18n } from "../../../i18n";
import { PhGitCommit } from "@phosphor-icons/vue";
import type { GitHistory } from "../../../composables/git/history/useGitHistory";
const { t } = useI18n();
defineProps<{ history: GitHistory }>();
</script>

<template>
  <div class="git-history-list" role="list" :aria-label="t(history.isFileHistory ? 'git.fileHistoryTitle' : 'git.historyTitle')">
    <p v-if="!history.filteredCommits.length && !history.isLoading" class="git-history-empty">
      {{ history.commits.length ? t("git.historyNoMatches") : t("git.noCommits") }}
    </p>
    <button
      v-for="commit in history.filteredCommits"
      :key="commit.hash"
      type="button"
      class="git-history-commit"
      :class="{ 'is-selected': history.selectedCommitHash === commit.hash }"
      role="listitem"
      @click="history.selectedCommitHash = commit.hash"
    >
      <PhGitCommit :size="15" class="git-history-commit-icon" aria-hidden="true" />
      <span class="git-history-commit-copy">
        <strong>{{ commit.subject || t("git.historyNoMessage") }}</strong>
        <span>{{ commit.author }} · {{ new Date(commit.date).toLocaleString() }}</span>
        <small>{{ commit.shortHash }}</small>
      </span>
    </button>
  </div>
</template>
