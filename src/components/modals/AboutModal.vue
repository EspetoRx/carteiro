<!-- src/components/modals/AboutModal.vue -->
<script setup lang="ts">
import BaseModal from "./BaseModal.vue";

defineProps<{
  isOpen: boolean;
}>();

defineEmits<{
  (e: "close"): void;
}>();
</script>

<template>
  <BaseModal
    :open="isOpen"
    title="About Carteiro"
    overlay-class="about-overlay"
    dialog-class="about-dialog"
    @close="$emit('close')"
  >
    <img class="about-logo" src="../../assets/carteiro.png" alt="Carteiro" />
    <h1>Carteiro</h1>
    <span class="about-version">Version 1.3.0</span>
    <p>
      A desktop and web HTTP client for sending requests, managing environments, and
      automating API checks with scripts.
    </p>
    <template #actions>
      <button class="about-action" type="button" @click="$emit('close')">
        Close
      </button>
    </template>
  </BaseModal>
</template>
