<!-- src/components/modals/AboutModal.vue -->
<script setup lang="ts">
defineProps<{
  isOpen: boolean;
}>();

defineEmits<{
  (e: "close"): void;
}>();
</script>

<template>
  <div v-if="isOpen" class="about-overlay" @click.self="$emit('close')">
    <section class="about-dialog" role="dialog" aria-modal="true">
      <button
        class="about-close"
        type="button"
        aria-label="Close About Carteiro"
        title="Close"
        @click="$emit('close')"
      >
        x
      </button>
      <img class="about-logo" src="../../assets/carteiro.png" alt="Carteiro" />
      <h1>Carteiro</h1>
      <span class="about-version">Version 1.3.0</span>
      <p>
        A desktop and web HTTP client for sending requests, managing environments, and
        automating API checks with scripts.
      </p>
      <button class="about-action" type="button" @click="$emit('close')">
        Close
      </button>
    </section>
  </div>
</template>
