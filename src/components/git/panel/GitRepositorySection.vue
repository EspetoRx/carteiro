<script setup lang="ts">
import { useI18n } from "../../../i18n";
import { PhArrowClockwise, PhFolderOpen, PhFileText, PhGitBranch, PhCaretDown, PhCaretRight } from "@phosphor-icons/vue";
import type { GitRepository } from "../../../composables/git/panel/useGitRepository";

import type { Workspace } from "../../../types/workspaces/workspace";
defineProps<{ repository: GitRepository; workspace: Workspace }>();
const { t } = useI18n();
</script>

<template>
  <section class="git-section git-repository-section">
    <header class="git-section-heading">
      <button
        class="git-section-toggle"
        type="button"
        :aria-expanded="repository.isSectionExpanded('repository')"
        @click="repository.toggleSection('repository')"
      >
        <PhCaretDown v-if="repository.isSectionExpanded('repository')" :size="13" />
        <PhCaretRight v-else :size="13" />
        <h2>{{ t("sidebar.git") }}</h2>
      </button>
      <div class="git-header-actions">
        <button class="git-icon-button" type="button" @click="repository.chooseWorkspaceFolder" :title="t('git.changeFolder')" :aria-label="t('git.changeFolder')">
          <PhFolderOpen :size="15" />
        </button>
        <button class="git-icon-button" type="button" @click="repository.reloadFromDisk" :title="t('git.reloadFromDisk')" :aria-label="t('git.reloadFromDisk')">
          <PhFileText :size="15" />
        </button>
        <button class="git-icon-button" type="button" :disabled="repository.isLoading" @click="repository.refresh(true)" :title="t('git.refresh')" :aria-label="t('git.refresh')">
          <PhArrowClockwise :size="15" />
        </button>
      </div>
    </header>
    <div v-if="repository.isSectionExpanded('repository')" class="git-section-content">
      <p v-if="workspace">{{ workspace.name }}</p>
      <div class="git-root-path" :title="repository.currentRoot">{{ repository.currentRoot }}</div>
      <div v-if="repository.canInitialize" class="git-empty-state">
        <p>{{ t("git.notInitialized") }}</p>
        <button
          class="git-primary-button git-init-button"
          type="button"
          :disabled="repository.isRunningCommand"
          @click="repository.runGit(['init'])"
        >
          <PhGitBranch :size="16" />
          {{ t("git.initialize") }}
        </button>
      </div>
    </div>
  </section>
</template>
