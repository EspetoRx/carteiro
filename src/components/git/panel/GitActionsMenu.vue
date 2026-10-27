<script setup lang="ts">
import { useI18n } from "../../../i18n";
import { PhDotsThree } from "@phosphor-icons/vue";
import type { GitRepository } from "../../../composables/git/panel/useGitRepository";
import type { GitChanges } from "../../../composables/git/panel/useGitChanges";
import type { GitActions } from "../../../composables/git/panel/useGitActions";
defineProps<{ repository: GitRepository; changes: GitChanges; actions: GitActions }>();
const { t } = useI18n();
</script>

<template>
  <div class="git-actions-menu">
    <button class="git-icon-button" type="button" :aria-expanded="actions.isActionsMenuOpen" :title="t('git.moreActions')" :aria-label="t('git.moreActions')" @click.stop="actions.isActionsMenuOpen = !actions.isActionsMenuOpen">
      <PhDotsThree :size="18" />
    </button>
    <div v-if="actions.isActionsMenuOpen" class="git-context-menu" @click.stop>
      <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.repositoryStatus?.hasRemote" @click="repository.runGit(['pull']); actions.isActionsMenuOpen = false">{{ t("git.pull") }}</button>
      <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.repositoryStatus?.hasRemote" @click="repository.runGit(['push']); actions.isActionsMenuOpen = false">{{ t("git.push") }}</button>
      <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.canCheckoutBranch" @click="actions.openBranchDialog('checkout')">{{ t("git.menu.checkout") }}</button>
      <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.repositoryStatus?.hasRemote" @click="repository.runGit(['fetch']); actions.isActionsMenuOpen = false">{{ t("git.fetch") }}</button>

      <details class="git-menu-group">
        <summary>{{ t("git.menu.changes") }}</summary>
        <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.unstagedFiles.length" @click="changes.stageAllChanges(); actions.isActionsMenuOpen = false">{{ t("git.menu.stageAllChanges") }}</button>
        <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.stagedFiles.length" @click="changes.unstageAllChanges(); actions.isActionsMenuOpen = false">{{ t("git.menu.unstageAllChanges") }}</button>
        <button class="git-menu-action git-menu-danger" type="button" :disabled="repository.isRunningCommand || !repository.changedFiles.length" @click="changes.discardAllChanges(); actions.isActionsMenuOpen = false">{{ t("git.menu.discardAllChanges") }}</button>
      </details>
      <details class="git-menu-group">
        <summary>{{ t("git.menu.commit") }}</summary>
        <details class="git-menu-subgroup">
          <summary>{{ t("git.menu.commit") }}</summary>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.stagedFiles.length" @click="changes.commitWithOptions(); actions.isActionsMenuOpen = false">{{ t("git.menu.commit") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.stagedFiles.length" @click="changes.commitWithOptions(); actions.isActionsMenuOpen = false">{{ t("git.menu.commitStaged") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.changedFiles.length" @click="changes.commitWithOptions({ includeAll: true }); actions.isActionsMenuOpen = false">{{ t("git.menu.commitAll") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.commits.length" @click="changes.undoLastCommit(); actions.isActionsMenuOpen = false">{{ t("git.menu.undoLastCommit") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand" @click="repository.runGit(['rebase', '--abort']); actions.isActionsMenuOpen = false">{{ t("git.menu.abortRebase") }}</button>
        </details>
        <details class="git-menu-subgroup">
          <summary>{{ t("git.menu.amendGroup") }}</summary>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.stagedFiles.length" @click="changes.commitWithOptions({ amend: true }); actions.isActionsMenuOpen = false">{{ t("git.menu.amend") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.stagedFiles.length" @click="changes.commitWithOptions({ amend: true }); actions.isActionsMenuOpen = false">{{ t("git.menu.amendStaged") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.changedFiles.length" @click="changes.commitWithOptions({ amend: true, includeAll: true }); actions.isActionsMenuOpen = false">{{ t("git.menu.amendAll") }}</button>
        </details>
        <details class="git-menu-subgroup">
          <summary>{{ t("git.menu.verifyGroup") }}</summary>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.stagedFiles.length" @click="changes.commitWithOptions({ noVerify: true }); actions.isActionsMenuOpen = false">{{ t("git.menu.commitNoVerify") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.stagedFiles.length" @click="changes.commitWithOptions({ sign: true }); actions.isActionsMenuOpen = false">{{ t("git.menu.signedCommit") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.changedFiles.length" @click="changes.commitWithOptions({ sign: true, includeAll: true }); actions.isActionsMenuOpen = false">{{ t("git.menu.signedCommitAll") }}</button>
        </details>
      </details>

      <details class="git-menu-group">
        <summary>{{ t("git.menu.sync") }}</summary>
        <details class="git-menu-subgroup">
          <summary>{{ t("git.pull") }}</summary>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.repositoryStatus?.hasRemote" @click="changes.runSynchronize(); actions.isActionsMenuOpen = false">{{ t("git.menu.synchronize") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.repositoryStatus?.hasRemote" @click="repository.runGit(['pull']); actions.isActionsMenuOpen = false">{{ t("git.pull") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.repositoryStatus?.hasRemote" @click="repository.runGit(['pull', '--rebase']); actions.isActionsMenuOpen = false">{{ t("git.menu.pullRebase") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand" @click="actions.openRemoteDialog('pull')">{{ t("git.menu.pullFrom") }}</button>
        </details>
        <details class="git-menu-subgroup">
          <summary>{{ t("git.push") }}</summary>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.repositoryStatus?.hasRemote" @click="repository.runGit(['push']); actions.isActionsMenuOpen = false">{{ t("git.push") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand" @click="actions.openRemoteDialog('push')">{{ t("git.menu.pushTo") }}</button>
        </details>
        <details class="git-menu-subgroup">
          <summary>{{ t("git.fetch") }}</summary>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.repositoryStatus?.hasRemote" @click="repository.runGit(['fetch']); actions.isActionsMenuOpen = false">{{ t("git.fetch") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand" @click="repository.runGit(['fetch', '--prune']); actions.isActionsMenuOpen = false">{{ t("git.menu.fetchPrune") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.repositoryStatus?.hasRemote" @click="repository.fetchRemotes(); actions.isActionsMenuOpen = false">{{ t("git.menu.fetchAll") }}</button>
        </details>
      </details>

      <details class="git-menu-group">
        <summary>{{ t("git.menu.branch") }}</summary>
        <details class="git-menu-subgroup">
          <summary>{{ t("git.menu.branchIntegrateGroup") }}</summary>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.canIntegrateBranch" @click="actions.openBranchDialog('merge')">{{ t("git.menu.merge") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.canIntegrateBranch" @click="actions.openBranchDialog('rebase')">{{ t("git.menu.rebase") }}</button>
        </details>
        <details class="git-menu-subgroup">
          <summary>{{ t("git.menu.branchCreateGroup") }}</summary>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand" @click.stop="actions.openCreateBranchDialog()">{{ t("git.createBranch") }}…</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand" @click="actions.openCreateBranchDialog(true)">{{ t("git.menu.createBranchFrom") }}</button>
        </details>
        <details class="git-menu-subgroup">
          <summary>{{ t("git.menu.branchManageGroup") }}</summary>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.branches.some((branch) => !branch.remote)" @click="actions.openRenameBranchDialog()">{{ t("git.menu.renameBranch") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.branches.some((branch) => !branch.remote && !branch.current)" @click="actions.openDeleteBranchDialog()">{{ t("git.menu.deleteBranch") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.repositoryStatus?.hasRemote" @click="actions.openRemoteDialog('delete-branch')">{{ t("git.menu.deleteRemoteBranch") }}</button>
        </details>
        <details class="git-menu-subgroup">
          <summary>{{ t("git.menu.branchPublishGroup") }}</summary>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.canPublishCurrentBranch" :title="repository.canPublishCurrentBranch ? t('git.menu.publishBranch') : t('git.menu.publishRequiresCurrentUnpublished')" @click="actions.openPublishBranchDialog()">{{ t("git.menu.publishBranch") }}</button>
        </details>
      </details>

      <details class="git-menu-group">
        <summary>{{ t("git.menu.remote") }}</summary>
        <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand" @click="actions.openRemoteDialog('add')">{{ t("git.menu.addRemote") }}</button>
        <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.repositoryStatus?.hasRemote" @click="actions.openRemoteDialog('remove')">{{ t("git.menu.removeRemote") }}</button>
      </details>

      <details class="git-menu-group">
        <summary>{{ t("git.menu.stash") }}</summary>
        <details class="git-menu-subgroup">
          <summary>{{ t("git.menu.stashCreateGroup") }}</summary>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.changedFiles.length" @click="actions.openStashCreationDialog('all')">{{ t("git.menu.stash") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.changedFiles.length" @click="actions.openStashCreationDialog('include-untracked')">{{ t("git.menu.stashIncludeUntracked") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.stagedFiles.length" @click="actions.openStashCreationDialog('staged')">{{ t("git.menu.stashStaged") }}</button>
        </details>
        <details class="git-menu-subgroup">
          <summary>{{ t("git.menu.stashApplyGroup") }}</summary>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand" @click="actions.openStashDialog('apply')">{{ t("git.menu.applyLatestStash") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand" @click="actions.openStashDialog('apply')">{{ t("git.menu.applyStash") }}</button>
        </details>
        <details class="git-menu-subgroup">
          <summary>{{ t("git.menu.stashPopGroup") }}</summary>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand" @click="actions.openStashDialog('pop')">{{ t("git.menu.popLatestStash") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand" @click="actions.openStashDialog('pop')">{{ t("git.menu.popStash") }}</button>
        </details>
        <details class="git-menu-subgroup">
          <summary>{{ t("git.menu.stashManageGroup") }}</summary>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand" @click="actions.openStashDialog('drop')">{{ t("git.menu.dropStash") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand" @click="actions.discardStashes(); actions.isActionsMenuOpen = false">{{ t("git.menu.clearStashes") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand" @click="repository.runGit(['stash', 'list']); actions.isActionsMenuOpen = false">{{ t("git.menu.listStashes") }}</button>
        </details>
      </details>

      <details class="git-menu-group">
        <summary>{{ t("git.menu.tags") }}</summary>
        <details class="git-menu-subgroup">
          <summary>{{ t("git.menu.tagManageGroup") }}</summary>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand" @click="actions.openTagCreationDialog()">{{ t("git.menu.createTag") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand" @click="actions.openDeleteTagDialog()">{{ t("git.menu.deleteTag") }}</button>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.repositoryStatus?.hasRemote" @click="actions.openDeleteTagDialog(true)">{{ t("git.menu.deleteRemoteTag") }}</button>
        </details>
        <details class="git-menu-subgroup">
          <summary>{{ t("git.menu.tagPushGroup") }}</summary>
          <button class="git-menu-action" type="button" :disabled="repository.isRunningCommand || !repository.repositoryStatus?.hasRemote" @click="actions.openRemoteDialog('push-tags')">{{ t("git.menu.pushTags") }}</button>
        </details>
      </details>
    </div>
  </div>
</template>
