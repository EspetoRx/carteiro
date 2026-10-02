<!-- src/components/modals/FlowDeleteModal.vue -->
<script setup lang="ts">
defineProps<{ flowName: string | null }>();
defineEmits<{ (e: "close"): void; (e: "confirm"): void }>();
</script>

<template>
  <div
    v-if="flowName !== null"
    class="save-choice-overlay"
    @click="$emit('close')"
  >
    <div class="save-choice-modal" @click.stop>
      <div class="save-choice-header">
        <h3>Delete Flow</h3>
        <p>Delete "{{ flowName }}"? This cannot be undone.</p>
      </div>
      <div class="save-choice-actions">
        <button class="save-choice-secondary" @click="$emit('close')">
          Cancel
        </button>
        <button
          class="save-choice-primary"
          style="background: #c0392b"
          @click="$emit('confirm')"
        >
          Delete
        </button>
      </div>
    </div>
  </div>
</template>
