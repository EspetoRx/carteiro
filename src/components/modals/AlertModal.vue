<!-- src/components/modals/AlertModal.vue -->
<script setup lang="ts">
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
  <div v-if="isOpen" class="save-choice-overlay" @click="emit('close')">
    <div class="save-choice-modal delete-confirm-box" @click.stop>
      <div class="save-choice-header">
        <h3>{{ title || "Notice" }}</h3>
        <p class="delete-msg" style="margin-top: 8px">
          {{ message }}
        </p>
      </div>

      <div class="save-choice-actions create-actions" style="margin-top: 20px">
        <button class="save-choice-primary" @click="emit('close')">
          <span>✔️</span> OK
        </button>
      </div>
    </div>
  </div>
</template>
