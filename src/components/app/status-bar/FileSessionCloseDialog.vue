<script setup lang="ts">
import { useI18n } from "../../../i18n";
import type { FileClosePrompt } from "../../../composables/app/status-bar/useFileSessionClose";
import { PhFloppyDisk, PhHardDrive, PhTrash, PhX } from "@phosphor-icons/vue";
import { ref } from "vue";
import { useModalFocus } from "../../../composables/common/useModalFocus";

const emit = defineEmits<{
  (event: "save"): void;
  (event: "close", removeFromMemory: boolean): void;
}>();
const fileClosePrompt = defineModel<FileClosePrompt | null>({ required: true });
const { t } = useI18n();
const dialogElement = ref<HTMLElement | null>(null);
useModalFocus(dialogElement, () => !!fileClosePrompt.value, () => fileClosePrompt.value = null);
</script>

<template>
  <div
    v-if="fileClosePrompt"
    class="file-close-overlay"
    role="presentation"
    @click.self="fileClosePrompt = null"
  >
    <section
      ref="dialogElement"
      tabindex="-1"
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
            <PhX :size="16" aria-hidden="true" />
            {{ t("common.cancel") }}
          </button>
          <button
            type="button"
            class="save-choice-secondary file-close-dialog__remove"
            @click="fileClosePrompt.step = 'memory'"
          >
            <PhTrash :size="16" aria-hidden="true" />
            {{ t("file.closeWithoutSaving") }}
          </button>
          <button
            type="button"
            class="save-choice-primary"
            :disabled="fileClosePrompt.session.operation === 'writing'"
            @click="emit('save')"
          >
            <PhFloppyDisk :size="16" aria-hidden="true" />
            {{ t("file.closeSaveChanges") }}
          </button>
        </template>
        <template v-else>
          <button
            type="button"
            class="save-choice-secondary"
            @click="fileClosePrompt = null"
          >
            <PhX :size="16" aria-hidden="true" />
            {{ t("common.cancel") }}
          </button>
          <button
            type="button"
            class="save-choice-secondary file-close-dialog__remove"
            @click="emit('close', true)"
          >
            <PhTrash :size="16" aria-hidden="true" />
            {{ t("file.removeFromMemory") }}
          </button>
          <button
            type="button"
            class="save-choice-primary"
            @click="emit('close', false)"
          >
            <PhHardDrive :size="16" aria-hidden="true" />
            {{ t("file.keepInMemory") }}
          </button>
        </template>
      </div>
    </section>
  </div>
</template>
