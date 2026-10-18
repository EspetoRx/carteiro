<script setup lang="ts">
import { useI18n } from "../../../i18n";
import type { GitDialog } from "../../../composables/git/panel/useGitActionDialog";
defineProps<{ dialog: GitDialog }>();
const { t } = useI18n();
</script>

<template>
  <Teleport to="body">
    <div
      v-if="dialog.gitActionDialog"
      class="git-action-dialog-backdrop"
      @click.self="dialog.closeGitActionDialog"
    >
      <form
        class="git-action-dialog"
        role="dialog"
        aria-modal="true"
        :aria-label="dialog.gitActionDialog.title"
        @submit.prevent="dialog.submitGitActionDialog"
      >
        <header class="git-action-dialog-header">
          <h2>{{ dialog.gitActionDialog.title }}</h2>
          <button
            type="button"
            class="git-dialog-close"
            :aria-label="t('git.menu.cancel')"
            :disabled="dialog.gitActionDialogSubmitting"
            @click="dialog.closeGitActionDialog"
          >×</button>
        </header>
        <p v-if="dialog.gitActionDialog.description" class="git-action-dialog-description">
          {{ dialog.gitActionDialog.description }}
        </p>
        <label
          v-for="field in dialog.gitActionDialog.fields"
          :key="field.key"
          class="git-action-dialog-field"
        >
          <span>{{ field.label }}</span>
          <select
            v-if="field.options?.length"
            v-model="field.value"
            :disabled="dialog.gitActionDialogSubmitting"
          >
            <option
              v-for="option in field.options"
              :key="`${field.key}:${option.value}`"
              :value="option.value"
            >{{ option.label }}</option>
          </select>
          <input
            v-else
            v-model="field.value"
            :disabled="dialog.gitActionDialogSubmitting"
            autocomplete="off"
          />
        </label>
        <p v-if="dialog.gitActionDialogError" class="git-action-dialog-error" role="alert">
          {{ dialog.gitActionDialogError }}
        </p>
        <footer class="git-action-dialog-footer">
          <button
            class="git-secondary-button"
            type="button"
            :disabled="dialog.gitActionDialogSubmitting"
            @click="dialog.closeGitActionDialog"
          >{{ t("git.menu.cancel") }}</button>
          <button
            class="git-primary-button"
            type="submit"
            :disabled="dialog.gitActionDialogSubmitting"
          >{{ dialog.gitActionDialogSubmitting ? t("git.running") : dialog.gitActionDialog.submitLabel }}</button>
        </footer>
      </form>
    </div>
  </Teleport>
</template>
