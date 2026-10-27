<script setup lang="ts">
import { useI18n } from "../../../i18n";

import type { GitHistory } from "../../../composables/git/history/useGitHistory";
import GitCommitFiles from "./GitCommitFiles.vue";

defineProps<{ history: GitHistory }>();
const emit = defineEmits<{ (event: "open-file-history", path: string): void }>();
const { t } = useI18n();
</script>

<template>
  <aside v-if="history.selectedCommit && !history.isFileHistory" class="git-history-details">
    <header class="git-history-details-heading">
      <div>
        <h2>{{ history.selectedCommit.subject || t("git.historyNoMessage") }}</h2>
        <p><strong>{{ t("git.historyAuthor") }}:</strong> {{ history.selectedCommit.author }} &lt;{{ history.selectedCommit.email }}&gt;</p>
        <p><strong>{{ t("git.historyDate") }}:</strong> {{ new Date(history.selectedCommit.date).toLocaleString() }}</p>
        <code>{{ history.selectedCommit.hash }}</code>
      </div>
    </header>
    <pre v-if="history.selectedCommit.body">{{ history.selectedCommit.body }}</pre>
    <GitCommitFiles :history="history" @open-file-history="emit('open-file-history', $event)" />
  </aside>
</template>
