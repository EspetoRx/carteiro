<script setup lang="ts">
import { PhFile } from "@phosphor-icons/vue";
import type { GitHistoryProps, GitHistoryEmit } from "../../types/git/history";
import { useGitHistory } from "../../composables/git/history/useGitHistory";
import GitHistoryToolbar from "./history/GitHistoryToolbar.vue";
import GitCommitList from "./history/GitCommitList.vue";
import GitCommitDetails from "./history/GitCommitDetails.vue";

const props = defineProps<GitHistoryProps>();
const emit = defineEmits<GitHistoryEmit>();
const history = useGitHistory(props, emit);
function openFileHistory(path: string) {
  emit("open-file-history", { workspaceId: history.historyWorkspaceId, rootPath: history.historyRoot, path });
}
</script>

<template>
<section class="git-history-view">
    <GitHistoryToolbar :history="history" />
    <div v-if="history.isFileHistory" class="git-history-file-heading">
      <PhFile :size="16" aria-hidden="true" />
      <strong>{{ history.historyFilePath }}</strong>
    </div>
    <p v-if="history.errorMessage" class="git-history-error" role="alert">{{ history.errorMessage }}</p>
    <div class="git-history-content">
      <GitCommitList :history="history" />
      <GitCommitDetails :history="history" @open-file-history="openFileHistory" />
    </div>
  </section>
</template>

<style src="../../styles/git/git-history-tab.css"></style>
