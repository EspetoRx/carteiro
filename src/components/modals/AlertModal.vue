<!-- src/components/modals/AlertModal.vue -->
<script setup lang="ts">
import { PhCheck } from "@phosphor-icons/vue";
import BaseModal from "./BaseModal.vue";

defineProps<{
  isOpen: boolean;
  title?: string;
  message: string;
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();
</script>

<template>
  <BaseModal
    :open="isOpen"
    :title="title || 'Notice'"
    :description="message"
    description-class="alert-modal-description"
    dialog-class="delete-confirm-box"
    actions-class="create-actions modal-actions-spaced"
    @close="emit('close')"
  >
    <template #actions>
      <button class="save-choice-primary" @click="emit('close')">
        <PhCheck :size="16" aria-hidden="true" /> OK
      </button>
    </template>
  </BaseModal>
</template>
