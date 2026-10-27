<script setup lang="ts">
import { useI18n } from "../../../i18n";
import { PhCaretDown, PhCaretRight } from "@phosphor-icons/vue";
import type { GitRepository } from "../../../composables/git/panel/useGitRepository";

defineProps<{ repository: GitRepository }>();
const { t } = useI18n();
</script>

<template>
  <section class="git-section git-history-section">
    <header class="git-section-heading">
      <button class="git-section-toggle" type="button" :aria-expanded="repository.isSectionExpanded('history')" @click="repository.toggleSection('history')">
        <PhCaretDown v-if="repository.isSectionExpanded('history')" :size="13" />
        <PhCaretRight v-else :size="13" />
        <h3>{{ t("git.history") }}</h3>
      </button>
    </header>
    <div v-if="repository.isSectionExpanded('history')" class="git-section-content">
      <p v-if="!repository.commits.length" class="git-muted">{{ t("git.noCommits") }}</p>
      <pre v-else class="git-commit-graph">{{ repository.repositoryStatus?.graph }}</pre>
    </div>
  </section>

  <section class="git-section git-command-section">
    <header class="git-section-heading">
      <button class="git-section-toggle" type="button" :aria-expanded="repository.isSectionExpanded('command')" @click="repository.toggleSection('command')">
        <PhCaretDown v-if="repository.isSectionExpanded('command')" :size="13" />
        <PhCaretRight v-else :size="13" />
        <h3>{{ t("git.advancedCommand") }}</h3>
      </button>
    </header>
    <div v-if="repository.isSectionExpanded('command')" class="git-section-content">
      <form class="git-command-form" @submit.prevent="repository.runCustomCommand">
        <span aria-hidden="true">git</span>
        <input v-model="repository.commandInput" :placeholder="t('git.commandPlaceholder')" />
        <button type="submit" :disabled="repository.isRunningCommand">{{ t("git.run") }}</button>
      </form>
    </div>
  </section>
</template>
