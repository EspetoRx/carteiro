<script setup lang="ts">
import { toRef } from "vue";
import { useI18n } from "../../../i18n";
import { PhCaretDown } from "@phosphor-icons/vue";
import type { GitRepository } from "../../../composables/git/panel/useGitRepository";
import type { GitChanges } from "../../../composables/git/panel/useGitChanges";

const props = defineProps<{ repository: GitRepository; changes: GitChanges }>();
const commitMessageInput = toRef(props.changes, "commitMessageInput");
const { t } = useI18n();
</script>

<template>
  <textarea
    ref="commitMessageInput"
    v-model="changes.commitMessage"
    class="git-commit-message"
    :class="{ 'is-highlighted': changes.isCommitMessageHighlighted }"
    rows="2"
    :placeholder="t('git.commitMessage')"
  ></textarea>
  <div class="git-commit-control">
    <button
      class="git-primary-button git-commit-button"
      type="button"
      :disabled="repository.isRunningCommand || (changes.activeCommitAction === 'stage-all' && !repository.unstagedFiles.length) || (changes.activeCommitAction === 'sync' && !repository.repositoryStatus?.hasRemote) || (changes.activeCommitAction !== 'stage-all' && changes.activeCommitAction !== 'sync' && (!changes.commitMessage.trim() || !repository.stagedFiles.length))"
      @click="changes.runCommitAction"
    >
      {{ t(changes.commitActionLabelKey) }}
    </button>
    <div class="git-commit-action-picker">
      <button
        class="git-primary-button git-commit-action-toggle"
        type="button"
        :aria-expanded="changes.isCommitActionMenuOpen"
        :aria-label="t('git.commitActionOptions')"
        :title="t('git.commitActionOptions')"
        @click="changes.isCommitActionMenuOpen = !changes.isCommitActionMenuOpen"
      >
        <PhCaretDown :size="13" />
      </button>
      <div v-if="changes.isCommitActionMenuOpen" class="git-commit-action-menu">
        <div class="git-commit-action-group">
          <span>{{ t("git.commitActionGroupCommit") }}</span>
          <button type="button" :class="{ selected: changes.activeCommitAction === 'commit' }" @click="changes.selectCommitAction('commit')">{{ t("git.commit") }}</button>
          <button type="button" :class="{ selected: changes.activeCommitAction === 'amend' }" @click="changes.selectCommitAction('amend')">{{ t("git.menu.amend") }}</button>
        </div>
        <div class="git-commit-action-group">
          <span>{{ t("git.commitActionGroupSync") }}</span>
          <button type="button" :class="{ selected: changes.activeCommitAction === 'commit-push' }" @click="changes.selectCommitAction('commit-push')">{{ t("git.menu.commitAndPush") }}</button>
          <button type="button" :class="{ selected: changes.activeCommitAction === 'sync' }" @click="changes.selectCommitAction('sync')">{{ t("git.menu.synchronize") }}</button>
        </div>
      </div>
    </div>
  </div>
</template>
