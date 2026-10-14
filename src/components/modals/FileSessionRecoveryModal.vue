<script setup lang="ts">
import type { PersistedFileSession } from "../../composables/useFileSessions";
import { useI18n } from "../../i18n";
import BaseModal from "./BaseModal.vue";
import { isDesktopRuntime } from "../../utils/httpTransport";

defineProps<{ sessions: PersistedFileSession[] }>();

const emit = defineEmits<{
  (event: "keep", id: string): void;
  (event: "discard", id: string): void;
}>();

const { t } = useI18n();
const isDesktop = isDesktopRuntime();

function kindLabel(kind: PersistedFileSession["kind"]) {
  return t(`fileRecovery.kind.${kind}`);
}
</script>

<template>
  <BaseModal
    :open="sessions.length > 0"
    :title="t('fileRecovery.title')"
    :description="t(isDesktop ? 'fileRecovery.description' : 'fileRecovery.browserDescription')"
    dialog-class="recovery-modal"
    :close-on-overlay="false"
    :show-close-button="false"
  >
    <ul class="recovery-list">
      <li v-for="session in sessions" :key="session.id">
        <div class="recovery-file-info">
          <strong>{{ session.path.split(/[\\/]/).pop() }}</strong>
          <span>{{ kindLabel(session.kind) }}</span>
          <small>{{ session.path }}</small>
        </div>
        <div class="recovery-actions">
          <button
            class="save-choice-secondary"
            @click="emit('keep', session.id)"
          >
            {{ t("fileRecovery.keep") }}
          </button>
          <button
            class="save-choice-primary recovery-discard"
            @click="emit('discard', session.id)"
          >
            {{ t("fileRecovery.discard") }}
          </button>
        </div>
      </li>
    </ul>
  </BaseModal>
</template>

<style scoped>
:deep(.recovery-modal) {
  width: min(680px, calc(100vw - 32px));
  max-width: 680px;
  max-height: calc(100vh - 40px);
  overflow: auto;
}

.recovery-list {
  display: grid;
  gap: 10px;
  max-height: 55vh;
  margin: 16px 0 0;
  padding: 0;
  overflow: auto;
  list-style: none;
}

.recovery-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 12px;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  background: var(--bg-secondary, rgba(127, 127, 127, 0.08));
}

.recovery-file-info {
  display: grid;
  gap: 4px;
  min-width: 0;
  color: var(--text-main);
}

.recovery-file-info span,
.recovery-file-info small {
  color: var(--text-muted);
  font-size: 12px;
}

.recovery-file-info small {
  overflow-wrap: anywhere;
}

.recovery-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
}

.recovery-actions button {
  padding: 7px 10px;
  border-radius: 4px;
  cursor: pointer;
}

.recovery-discard {
  background: #a83232;
}

@media (max-width: 560px) {
  .recovery-list li {
    align-items: stretch;
    flex-direction: column;
  }

  .recovery-actions {
    justify-content: flex-end;
  }
}
</style>
