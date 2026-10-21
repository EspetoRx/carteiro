<script setup lang="ts">
import type { PersistedFileSession } from "../../composables/files/useFileSessions";
import { useI18n } from "../../i18n";
import BaseModal from "../common/BaseModal.vue";
import { isDesktopRuntime } from "../../utils/requests/httpTransport";
import { PhHardDrive, PhTrash } from "@phosphor-icons/vue";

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
            <PhHardDrive :size="16" aria-hidden="true" />
            {{ t("fileRecovery.keep") }}
          </button>
          <button
            class="save-choice-primary recovery-discard"
            @click="emit('discard', session.id)"
          >
            <PhTrash :size="16" aria-hidden="true" />
            {{ t("fileRecovery.discard") }}
          </button>
        </div>
      </li>
    </ul>
  </BaseModal>
</template>

<style scoped src="../../styles/files/file-session-recovery-modal.css"></style>
