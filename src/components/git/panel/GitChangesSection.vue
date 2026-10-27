<script setup lang="ts">
import { useI18n } from "../../../i18n";
import { PhArrowClockwise, PhArrowUUpLeft, PhGitCommit, PhClock, PhCaretDown, PhCaretRight } from "@phosphor-icons/vue";
import type { GitRepository } from "../../../composables/git/panel/useGitRepository";
import type { GitChanges } from "../../../composables/git/panel/useGitChanges";
import type { GitActions } from "../../../composables/git/panel/useGitActions";
import GitActionsMenu from "./GitActionsMenu.vue";
import GitCommitControls from "./GitCommitControls.vue";
import GitWorkingTree from "./GitWorkingTree.vue";
defineProps<{ repository: GitRepository; changes: GitChanges; actions: GitActions }>();
const { t } = useI18n();
</script>

<template>
  <section class="git-section">
    <header class="git-section-heading git-changes-heading">
      <button
        class="git-section-toggle"
        type="button"
        :aria-expanded="repository.isSectionExpanded('changes')"
        @click="repository.toggleSection('changes')"
      >
        <PhCaretDown v-if="repository.isSectionExpanded('changes')" :size="13" />
        <PhCaretRight v-else :size="13" />
        <h3>{{ t("git.changes") }}</h3>
      </button>
      <div class="git-changes-actions">
        <div class="git-hover-actions">
          <button class="git-icon-button" type="button" :title="t('git.commit')" :aria-label="t('git.commit')" @click="changes.focusCommitMessage()">
            <PhGitCommit :size="15" />
          </button>
          <button class="git-icon-button" type="button" :title="t('git.history')" :aria-label="t('git.history')" @click="repository.showHistory">
            <PhClock :size="15" />
          </button>
          <button class="git-icon-button" type="button" :disabled="repository.isLoading" :title="t('git.refresh')" :aria-label="t('git.refresh')" @click="repository.refresh()">
            <PhArrowClockwise :size="15" />
          </button>
          <GitActionsMenu :repository="repository" :changes="changes" :actions="actions" />
          <button
            v-if="repository.changedFiles.length"
            class="git-icon-button git-discard-all"
            type="button"
            :disabled="repository.isRunningCommand"
            :title="t('git.undoAllChanges')"
            :aria-label="t('git.undoAllChanges')"
            @click="changes.discardAllChanges"
          >
            <PhArrowUUpLeft :size="15" />
          </button>
        </div>
      </div>
    </header>
    <div v-if="repository.isSectionExpanded('changes')" class="git-section-content">
      <GitCommitControls :repository="repository" :changes="changes" />
      <GitWorkingTree :repository="repository" :changes="changes" />
    </div>
  </section>
</template>
