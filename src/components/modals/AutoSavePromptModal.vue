<!-- src/components/modals/AutoSavePromptModal.vue -->
<script setup lang="ts">
import { useI18n } from "../../i18n";
import {
  answerAutoSavePrompt,
  autoSavePrompt,
} from "../../composables/useFileSessions";

const { t } = useI18n();
</script>

<template>
  <div
    v-if="autoSavePrompt"
    class="save-choice-overlay"
    @click="answerAutoSavePrompt(false)"
  >
    <div class="save-choice-modal" @click.stop>
      <div class="save-choice-header">
        <h3>{{ t("file.autoSave") }}</h3>
        <p>{{ t("file.autoSavePrompt", { name: autoSavePrompt.name }) }}</p>
      </div>

      <div class="save-choice-actions create-actions" style="margin-top: 20px">
        <button
          class="save-choice-secondary btn-cancel"
          @click="answerAutoSavePrompt(false)"
        >
          {{ t("file.autoSaveKeepMemory") }}
        </button>
        <button class="save-choice-primary" @click="answerAutoSavePrompt(true)">
          {{ t("file.autoSaveEnable") }}
        </button>
      </div>
    </div>
  </div>
</template>
