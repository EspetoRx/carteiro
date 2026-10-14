<!-- src/components/modals/WorkspaceDeleteModal.vue -->
<script setup lang="ts">
import type { Workspace } from "../../types/sidebar";
import { useI18n } from "../../i18n";
import { PhX, PhTrashSimple } from "@phosphor-icons/vue";
import BaseModal from "./BaseModal.vue";

const { t } = useI18n();

defineProps<{
  isOpen: boolean;
  workspace: Workspace | null;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "confirm"): void;
}>();
</script>

<template>
  <BaseModal
    :open="isOpen && Boolean(workspace)"
    :title="t('modal.deleteWorkspace')"
    :description="
      t('modal.deleteWorkspaceMessage', { name: workspace?.name ?? '' })
    "
    dialog-class="delete-confirm-box"
    actions-class="create-actions modal-actions-spaced"
    @close="emit('close')"
  >
    <template #actions>
      <button class="save-choice-secondary btn-cancel" @click="emit('close')">
        <PhX :size="16" aria-hidden="true" /> {{ t("common.cancel") }}
      </button>
      <button
        class="btn-delete-confirm save-choice-primary"
        @click="emit('confirm')"
      >
        <PhTrashSimple :size="16" aria-hidden="true" />
        {{ t("common.delete") }}
      </button>
    </template>
  </BaseModal>
</template>
