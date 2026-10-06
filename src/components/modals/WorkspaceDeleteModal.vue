<!-- src/components/modals/WorkspaceDeleteModal.vue -->
<script setup lang="ts">
import type { Workspace } from "../../types/sidebar";
import { useI18n } from "../../i18n";
import { PhX, PhTrashSimple } from "@phosphor-icons/vue";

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
  <div
    v-if="isOpen && workspace"
    class="save-choice-overlay"
    @click="emit('close')"
  >
    <div class="save-choice-modal delete-confirm-box" @click.stop>
      <div class="save-choice-header">
        <h3>{{ t("modal.deleteWorkspace") }}</h3>
        <p>
          {{ t("modal.deleteWorkspaceMessage", { name: workspace.name }) }}
        </p>
      </div>

      <div class="save-choice-actions create-actions" style="margin-top: 20px">
        <button class="save-choice-secondary btn-cancel" @click="emit('close')">
          <PhX :size="16" aria-hidden="true" /> {{ t("common.cancel") }}
        </button>
        <button
          class="btn-delete-confirm save-choice-primary"
          @click="emit('confirm')"
        >
          <PhTrashSimple :size="16" aria-hidden="true" /> {{ t("common.delete") }}
        </button>
      </div>
    </div>
  </div>
</template>
