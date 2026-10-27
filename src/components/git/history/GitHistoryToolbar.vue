<script setup lang="ts">
import { useI18n } from "../../../i18n";
import { PhArrowClockwise, PhMagnifyingGlass } from "@phosphor-icons/vue";
import type { GitHistory } from "../../../composables/git/history/useGitHistory";
const { t } = useI18n();
defineProps<{ history: GitHistory }>();
</script>

<template>
  <header class="git-history-toolbar">
    <label class="git-history-search">
      <PhMagnifyingGlass :size="15" aria-hidden="true" />
      <input
        v-model="history.searchTerms"
        type="search"
        :placeholder="t(history.isFileHistory ? 'git.fileHistorySearch' : 'git.historySearch')"
        :aria-label="t(history.isFileHistory ? 'git.fileHistorySearch' : 'git.historySearch')"
      />
    </label>
    <label v-if="!history.isFileHistory" class="git-history-filter">
      <span>{{ t("git.historyBranch") }}</span>
      <select v-model="history.selectedBranch">
        <option v-for="branch in history.branches" :key="branch" :value="branch">{{ branch }}</option>
      </select>
    </label>
    <label v-if="!history.isFileHistory" class="git-history-filter">
      <span>{{ t("git.historyAuthor") }}</span>
      <select v-model="history.selectedAuthor">
        <option value="">{{ t("git.historyAllAuthors") }}</option>
        <option v-for="author in history.authors" :key="author" :value="author">{{ author }}</option>
      </select>
    </label>
    <button
      type="button"
      class="git-history-refresh"
      :disabled="history.isLoading"
      :title="t('git.refresh')"
      :aria-label="t('git.refresh')"
      @click="history.refreshHistory()"
    >
      <PhArrowClockwise :size="16" :class="{ 'is-spinning': history.isLoading }" />
    </button>
  </header>
</template>
