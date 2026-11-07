<!-- src/components/workspaces/WorkspaceCreateModal.vue -->
<script setup lang="ts">
import { ref, computed } from "vue";
import type { Workspace } from "../../types/workspaces/workspace";
import { useI18n } from "../../i18n";
import BaseModal from "../common/BaseModal.vue";
import { PhPlus, PhX } from "@phosphor-icons/vue";

const props = defineProps<{
  isOpen: boolean;
  workspaces: Workspace[];
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "confirm", name: string): void;
}>();

const { t } = useI18n();
const workspaceName = ref("");

const trimmedName = computed(() => workspaceName.value.trim());

const isDuplicate = computed(() => {
  if (!trimmedName.value) return false;
  return (props.workspaces || []).some(
    (w) => w.name.trim().toLowerCase() === trimmedName.value.toLowerCase(),
  );
});

const isInvalid = computed(() => !trimmedName.value || isDuplicate.value);

function handleConfirm() {
  if (isInvalid.value) return;
  emit("confirm", trimmedName.value);
  workspaceName.value = "";
}

function handleClose() {
  workspaceName.value = "";
  emit("close");
}
</script>

<template>
  <BaseModal
    :open="isOpen"
    dialog-class="workspace-create-dialog"
    :title="t('modal.createWorkspace')"
    :description="t('modal.createWorkspaceDescription')"
    @close="handleClose"
  >
    <div class="modal-body workspace-create-body">
      <label class="workspace-create-label" for="workspace-create-name">
        {{ t("modal.workspaceNameLabel") }}
      </label>
      <input
        v-model="workspaceName"
        id="workspace-create-name"
        type="text"
        :placeholder="t('modal.workspaceNamePlaceholder')"
        class="workspace-input workspace-create-input"
        autofocus
        @keydown.enter.prevent="handleConfirm"
      />
      <span class="workspace-create-error" role="alert"
        v-if="isDuplicate"
      >
        {{ t("modal.workspaceDuplicate") }}
      </span>
    </div>

    <template #actions>
      <button id="workspace-create-cancel" class="save-choice-secondary" @click="handleClose">
        <PhX :size="16" aria-hidden="true" />
        {{ t("common.cancel") }}
      </button>
      <button
        class="save-choice-primary"
        id="workspace-create-confirm"
        @click="handleConfirm"
        :disabled="isInvalid"
      >
        <PhPlus :size="16" aria-hidden="true" />
        {{ t("common.create") }}
      </button>
    </template>
  </BaseModal>
</template>

<style scoped src="../../styles/workspaces/workspace-create-modal.css"></style>
