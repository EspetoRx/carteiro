<script setup lang="ts">
import { useI18n } from "../../../i18n";
import type { FileClosePrompt } from "../../../composables/app/status-bar/useFileSessionClose";

const emit = defineEmits<{
  (event: "save"): void;
  (event: "close", removeFromMemory: boolean): void;
}>();
const fileClosePrompt = defineModel<FileClosePrompt | null>({ required: true });
const { t } = useI18n();
</script>

<template>
  <div
    v-if="fileClosePrompt"
    class="file-close-overlay"
    role="presentation"
    @click.self="fileClosePrompt = null"
  >
    <section
      class="file-close-dialog"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="'file-close-title'"
    >
      <h2 id="file-close-title">{{ t("file.closeTitle") }}</h2>
      <p v-if="fileClosePrompt.step === 'save'">
        {{
          t("file.closeSavePrompt", {
            name: fileClosePrompt.session.name,
          })
        }}
      </p>
      <p v-else>
        {{
          t("file.closeMemoryPrompt", {
            name: fileClosePrompt.session.name,
          })
        }}
      </p>
      <p
        v-if="fileClosePrompt.error"
        class="file-close-dialog__error"
        role="alert"
      >
        {{ fileClosePrompt.error }}
      </p>
      <div class="file-close-dialog__actions">
        <template v-if="fileClosePrompt.step === 'save'">
          <button
            type="button"
            class="save-choice-secondary"
            @click="fileClosePrompt = null"
          >
            {{ t("common.cancel") }}
          </button>
          <button
            type="button"
            class="save-choice-secondary"
            @click="fileClosePrompt.step = 'memory'"
          >
            {{ t("file.closeWithoutSaving") }}
          </button>
          <button
            type="button"
            class="save-choice-primary"
            :disabled="fileClosePrompt.session.operation === 'writing'"
            @click="emit('save')"
          >
            {{ t("file.closeSaveChanges") }}
          </button>
        </template>
        <template v-else>
          <button
            type="button"
            class="save-choice-secondary"
            @click="fileClosePrompt = null"
          >
            {{ t("common.cancel") }}
          </button>
          <button
            type="button"
            class="save-choice-secondary file-close-dialog__remove"
            @click="emit('close', true)"
          >
            {{ t("file.removeFromMemory") }}
          </button>
          <button
            type="button"
            class="save-choice-primary"
            @click="emit('close', false)"
          >
            {{ t("file.keepInMemory") }}
          </button>
        </template>
      </div>
    </section>
  </div>
</template>
