<!-- src/components/app/AboutModal.vue -->
<script setup lang="ts">
import BaseModal from "../common/BaseModal.vue";
import { PhX } from "@phosphor-icons/vue";

const appVersion = __APP_VERSION__;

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
    <template #header="{ titleId }">
      <header class="save-choice-header">
        <h3 :id="titleId" class="about-title" aria-label="About Carteiro">
          About
          <span class="about-wordmark">Carteiro</span>
        </h3>
      </header>
    </template>
    <div class="about-brand">
      <img class="about-logo" src="../../assets/carteiro.png" alt="" />
      <h1>
        <span class="about-wordmark">Carteiro</span>
      </h1>
    </div>
    <span class="about-version">Version {{ appVersion }}</span>
    <p>
      A desktop and web HTTP client for sending requests, managing environments, and
      automating API checks with scripts.
    </p>
    <template #actions>
      <button class="about-action" type="button" @click="$emit('close')">
        <PhX :size="16" aria-hidden="true" />
        <span>Close</span>
      </button>
    </template>
  </BaseModal>
</template>
