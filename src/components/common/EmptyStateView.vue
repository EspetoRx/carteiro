<!-- src/components/common/EmptyStateView.vue -->
<script setup lang="ts">
defineEmits<{
  (e: "new-request"): void;
  (e: "open-request"): void;
}>();
</script>

<template>
  <div class="empty-state-container">
    <div class="empty-state-card">
      <img
        src="../../assets/carteiro.png"
        alt="Carteiro Logo"
        class="empty-logo"
      />
      <h2>No requests or flows opened.</h2>
      <p>Create a new request or open a file to start testing your APIs.</p>

      <div class="empty-actions">
        <button class="btn-primary" @click="$emit('new-request')">
          <span>＋</span> New request
          <span class="shortcut">Ctrl+N</span>
        </button>
        <button class="btn-secondary" @click="$emit('open-request')">
          <span>📂</span> Open Request...
          <span class="shortcut">Ctrl+O</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
@import "../../styles/common/emptyStateView.css";
</style>
