<script setup lang="ts">
import { useI18n } from "../../../i18n";
import { PhArrowUUpLeft, PhCaretDown, PhCaretRight } from "@phosphor-icons/vue";
import type { GitRepository } from "../../../composables/git/panel/useGitRepository";
import type { GitChanges } from "../../../composables/git/panel/useGitChanges";

defineProps<{ repository: GitRepository; changes: GitChanges }>();
const { t } = useI18n();
</script>

<template>
  <section class="git-working-tree">
    <header class="git-section-heading">
      <button
        class="git-section-toggle"
        type="button"
        :aria-expanded="repository.isSectionExpanded('working-tree')"
        @click="repository.toggleSection('working-tree')"
      >
        <PhCaretDown v-if="repository.isSectionExpanded('working-tree')" :size="13" />
        <PhCaretRight v-else :size="13" />
        <h4>{{ t("git.workingTree") }}</h4>
      </button>
      <span class="git-working-tree-count">{{ repository.changedFiles.length }}</span>
    </header>
    <div v-if="repository.isSectionExpanded('working-tree')" class="git-section-content">
      <p v-if="!repository.changedFiles.length" class="git-muted">{{ t("git.workingTreeClean") }}</p>
      <template v-else>
        <div class="git-file-group">
          <div class="git-file-group-heading">
            <h5>{{ t("git.stagedChanges") }}</h5>
            <span>{{ repository.stagedFiles.length }}</span>
            <button
              v-if="changes.selectedStagedFiles.length"
              class="git-secondary-button git-selection-action"
              type="button"
              :disabled="repository.isRunningCommand"
              @click="changes.unstageFiles(changes.selectedStagedFiles)"
            >{{ t("git.unstageSelected", { count: changes.selectedStagedFiles.length }) }}</button>
          </div>
          <div v-if="repository.stagedFiles.length" class="git-files">
            <div v-for="file in repository.stagedFiles" :key="`staged:${file.path}`" class="git-changed-file">
              <input
                class="git-file-selection"
                type="checkbox"
                :checked="changes.isFileSelected('staged', file.path)"
                :aria-label="t('git.selectChange', { path: file.path })"
                @change="changes.toggleSelectedFile('staged', file.path)"
              />
              <code>{{ file.code }}</code>
              <button class="git-change-path" type="button" :title="t('git.openDiff')" :disabled="repository.isRunningCommand" @click="repository.openChangeDiff(file.path)">{{ file.path }}</button>
              <button type="button" :disabled="repository.isRunningCommand" :title="t('git.unstageFile')" @click="changes.unstageFiles([file.path])">−</button>
              <button type="button" :disabled="repository.isRunningCommand" :title="t('git.undoFileChanges')" :aria-label="t('git.undoFileChanges')" @click="changes.discardChange(file)"><PhArrowUUpLeft :size="13" /></button>
            </div>
          </div>
          <p v-else class="git-muted">{{ t("git.noStagedChanges") }}</p>
        </div>

        <div class="git-file-group">
          <div class="git-file-group-heading">
            <h5>{{ t("git.unstagedChanges") }}</h5>
            <span>{{ repository.unstagedFiles.length }}</span>
            <button
              v-if="changes.selectedUnstagedFiles.length"
              class="git-secondary-button git-selection-action"
              type="button"
              :disabled="repository.isRunningCommand"
              @click="changes.stageFiles(changes.selectedUnstagedFiles)"
            >{{ t("git.stageSelected", { count: changes.selectedUnstagedFiles.length }) }}</button>
          </div>
          <div v-if="repository.unstagedFiles.length" class="git-files">
            <div v-for="file in repository.unstagedFiles" :key="`unstaged:${file.path}`" class="git-changed-file">
              <input
                class="git-file-selection"
                type="checkbox"
                :checked="changes.isFileSelected('unstaged', file.path)"
                :aria-label="t('git.selectChange', { path: file.path })"
                @change="changes.toggleSelectedFile('unstaged', file.path)"
              />
              <code>{{ file.code }}</code>
              <button class="git-change-path" type="button" :title="t('git.openDiff')" :disabled="repository.isRunningCommand" @click="repository.openChangeDiff(file.path)">{{ file.path }}</button>
              <button type="button" :disabled="repository.isRunningCommand" :title="t('git.stageFile')" @click="changes.stageFiles([file.path])">+</button>
              <button type="button" :disabled="repository.isRunningCommand" :title="t('git.undoFileChanges')" :aria-label="t('git.undoFileChanges')" @click="changes.discardChange(file)"><PhArrowUUpLeft :size="13" /></button>
            </div>
          </div>
          <p v-else class="git-muted">{{ t("git.noUnstagedChanges") }}</p>
        </div>
      </template>
    </div>
  </section>
</template>
