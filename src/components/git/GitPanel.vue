<script setup lang="ts">
import { useI18n } from "../../i18n";
import { PhFolderOpen } from "@phosphor-icons/vue";
import type { GitPanelProps, GitPanelEmit } from "../../types/git/panel";
import { useGitRepository } from "../../composables/git/panel/useGitRepository";
import { useGitChanges } from "../../composables/git/panel/useGitChanges";
import { useGitActions } from "../../composables/git/panel/useGitActions";
import GitRepositorySection from "./panel/GitRepositorySection.vue";
import GitChangesSection from "./panel/GitChangesSection.vue";
import GitRepositoryOutput from "./panel/GitRepositoryOutput.vue";
import GitActionDialog from "./panel/GitActionDialog.vue";

const props = defineProps<GitPanelProps>();
const emit = defineEmits<GitPanelEmit>();
const { t } = useI18n();
const repository = useGitRepository(props, emit);
const changes = useGitChanges(props, emit, repository);
const actions = useGitActions(repository);
</script>

<template>
<section id="git-left-panel" class="git-panel" :aria-label="t('sidebar.git')">
    <template v-if="!workspace">
      <header class="git-section-heading git-empty-heading">
        <h2>{{ t("sidebar.git") }}</h2>
      </header>
      <div class="git-empty-state git-panel-empty-state">
        {{ t("git.noWorkspace") }}
      </div>
    </template>
    <template v-else>
      <template v-if="!workspace.projectPathSelected || !repository.currentRoot">
        <header class="git-section-heading git-empty-heading">
          <h2>{{ t("sidebar.git") }}</h2>
        </header>
        <div class="git-empty-state git-panel-empty-state">
          <p>{{ t("git.folderRequired") }}</p>
          <button class="git-primary-button" type="button" @click="repository.chooseWorkspaceFolder">
            <PhFolderOpen :size="16" /> {{ t("git.chooseFolder") }}
          </button>
        </div>
      </template>
      <template v-else>
        <GitRepositorySection :repository="repository" :workspace="workspace" />
        <template v-if="repository.repositoryStatus?.isRepository">
          <GitChangesSection :repository="repository" :changes="changes" :actions="actions" />
          <GitRepositoryOutput :repository="repository" />
        </template>
      </template>
    </template>
    <GitActionDialog :dialog="actions.dialog" />
  </section>
</template>

<style src="../../styles/git/git-panel.css"></style>
