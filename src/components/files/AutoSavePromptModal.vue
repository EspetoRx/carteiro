<!-- src/components/files/AutoSavePromptModal.vue -->
<script setup lang="ts">
import { useI18n } from "../../i18n";
import {
  answerAutoSavePrompt,
  autoSavePrompt,
} from "../../composables/files/useFileSessions";
import BaseModal from "../common/BaseModal.vue";

const { t } = useI18n();
</script>

<template>
  <BaseModal
    :open="Boolean(autoSavePrompt)"
    :title="t('file.autoSave')"
    :description="
      t('file.autoSavePrompt', { name: autoSavePrompt?.name ?? '' })
    "
    actions-class="create-actions modal-actions-spaced"
    @close="answerAutoSavePrompt(false)"
  >
    <template #actions>
      <button
        class="save-choice-secondary btn-cancel"
        @click="answerAutoSavePrompt(false)"
      >
        {{ t("file.autoSaveKeepMemory") }}
      </button>
      <button class="save-choice-primary" @click="answerAutoSavePrompt(true)">
        {{ t("file.autoSaveEnable") }}
      </button>
    </template>
  </BaseModal>
</template>
