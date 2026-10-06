<!-- src/components/modals/WorkspaceCreateModal.vue -->
<script setup lang="ts">
import { ref, computed } from "vue";
import type { Workspace } from "../../types/sidebar";
import { useI18n } from "../../i18n";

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
  <div v-if="isOpen" class="save-choice-overlay" @click="handleClose">
    <div class="save-choice-modal" @click.stop>
      <div class="save-choice-header">
        <h3>{{ t("modal.createWorkspace") }}</h3>
        <p>{{ t("modal.createWorkspaceDescription") }}</p>
      </div>

      <div class="modal-body" style="margin: 16px 0">
        <input
          v-model="workspaceName"
          type="text"
          :placeholder="t('modal.workspaceNamePlaceholder')"
          class="workspace-input"
          autofocus
          @keyup.enter="handleConfirm"
          style="
            width: 94.5%;
            padding: 8px 12px;
            border-radius: 4px;
            border: 1px solid var(--border-color, #ccc);
            background: var(--bg-input, transparent);
            color: inherit;
          "
        />
        <span
          v-if="isDuplicate"
          style="
            color: #e5484d;
            font-size: 12px;
            margin-top: 6px;
            display: block;
          "
        >
          {{ t("modal.workspaceDuplicate") }}
        </span>
      </div>

      <div class="save-choice-actions">
        <button class="save-choice-secondary" @click="handleClose">
          {{ t("common.cancel") }}
        </button>
        <button
          class="save-choice-primary"
          @click="handleConfirm"
          :disabled="isInvalid"
        >
          {{ t("common.create") }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.save-choice-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  pointer-events: none;
}
</style>
