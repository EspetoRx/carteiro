<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { ParsedRequestCode } from "../../utils/requestCodeParser";
import { parseRequestCode } from "../../utils/requestCodeParser";
import { useI18n } from "../../i18n";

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
  <div
    v-if="isOpen"
    class="save-choice-overlay paste-request-overlay"
    @click="emit('close')"
    @keydown="handleKeydown"
  >
    <section
      class="save-choice-modal paste-request-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paste-request-title"
      @click.stop
    >
      <header class="save-choice-header">
        <h3 id="paste-request-title">{{ t("request.pasteCode.title") }}</h3>
        <p>
          {{ t("request.pasteCode.description") }}
        </p>
      </header>

      <textarea
        v-model="code"
        class="paste-request-input"
        autofocus
        spellcheck="false"
        :placeholder="t('request.pasteCode.placeholder')"
        :aria-label="t('request.pasteCode.title')"
      ></textarea>

      <div class="paste-request-status" aria-live="polite">
        <span v-if="parsed">
          {{ t("request.pasteCode.detected", { language: parsed.language }) }}
        </span>
        <span v-else-if="error" class="paste-request-error">{{ error }}</span>
      </div>

      <footer class="save-choice-actions create-actions">
        <button class="save-choice-secondary btn-cancel" @click="emit('close')">
          {{ t("request.pasteCode.cancel") }}
        </button>
        <button
          class="save-choice-primary"
          :disabled="!code.trim()"
          @click="importRequest"
        >
          {{ t("request.pasteCode.create") }}
        </button>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.paste-request-overlay {
  z-index: 3000;
}

.paste-request-modal {
  width: min(720px, calc(100vw - 32px));
  max-width: 720px;
}

.paste-request-input {
  box-sizing: border-box;
  width: 100%;
  min-height: min(42vh, 360px);
  margin-top: 16px;
  padding: 12px;
  resize: vertical;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  outline: none;
  background: var(--bg-input, #1e1e1e);
  color: var(--text-main);
  font: 12px/1.5 "Fira Code", Monaco, Consolas, "Courier New", monospace;
}

html[data-theme="light"] .paste-request-input {
  background: var(--bg-input, #ffffff);
  color: var(--text-main, #1f2328);
}

.paste-request-input:focus {
  border-color: var(--accent-color, #0e639c);
}

.paste-request-status {
  min-height: 20px;
  margin-top: 8px;
  color: var(--text-muted);
  font-size: 12px;
}

.paste-request-error {
  color: var(--error-color, #e74c3c);
}

.paste-request-modal .save-choice-actions {
  margin-top: 12px;
}
</style>
