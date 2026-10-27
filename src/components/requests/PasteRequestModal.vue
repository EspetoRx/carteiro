<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { ParsedRequestCode } from "../../utils/requests/requestCodeParser";
import { parseRequestCode } from "../../utils/requests/requestCodeParser";
import { useI18n } from "../../i18n";
import BaseModal from "../common/BaseModal.vue";
import { PhArrowSquareIn, PhX } from "@phosphor-icons/vue";

const { t } = useI18n();

const props = defineProps<{ isOpen: boolean }>();

const emit = defineEmits<{
  (event: "close"): void;
  (event: "import", parsed: ParsedRequestCode): void;
}>();

const code = ref("");
const error = ref("");
const parsed = computed(() => {
  if (!code.value.trim()) return null;
  try {
    return parseRequestCode(code.value);
  } catch {
    return null;
  }
});

watch(
  () => props.isOpen,
  (isOpen) => {
    if (!isOpen) {
      code.value = "";
      error.value = "";
    }
  },
);

watch(code, () => {
  error.value = "";
});

function importRequest() {
  try {
    emit("import", parseRequestCode(code.value));
    error.value = "";
  } catch {
    error.value = t("request.pasteCode.error");
  }
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") emit("close");
  if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
    event.preventDefault();
    importRequest();
  }
}
</script>

<template>
  <BaseModal
    :open="isOpen"
    :title="t('request.pasteCode.title')"
    :description="t('request.pasteCode.description')"
    overlay-class="paste-request-overlay"
    dialog-class="paste-request-modal"
    @keydown="handleKeydown"
    @close="emit('close')"
  >
    <label class="paste-request-label" for="paste-request-input">
      {{ t("request.pasteCode.title") }}
    </label>
    <textarea
      id="paste-request-input"
      v-model="code"
      class="paste-request-input"
      autofocus
      spellcheck="false"
      :placeholder="t('request.pasteCode.placeholder')"
    ></textarea>

    <div class="paste-request-status" aria-live="polite">
      <span v-if="parsed">
        {{ t("request.pasteCode.detected", { language: parsed.language }) }}
      </span>
      <span v-else-if="error" class="paste-request-error">{{ error }}</span>
    </div>

    <template #actions>
      <button
        id="paste-request-cancel"
        class="save-choice-secondary btn-cancel"
        @click="emit('close')"
      >
        <PhX :size="16" aria-hidden="true" />
        {{ t("request.pasteCode.cancel") }}
      </button>
      <button
        class="save-choice-primary"
        :disabled="!code.trim()"
        @click="importRequest"
      >
        <PhArrowSquareIn :size="16" aria-hidden="true" />
        {{ t("request.pasteCode.create") }}
      </button>
    </template>
  </BaseModal>
</template>

<style scoped src="../../styles/requests/paste-request-modal.css"></style>
