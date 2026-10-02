<!-- src/components/common/EmptyStateView.vue -->
<script setup lang="ts">
import { useI18n } from "../../i18n";

const { t } = useI18n();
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
      <h2>{{ t("empty.title") }}</h2>
      <p>{{ t("empty.description") }}</p>

      <div class="empty-actions">
        <button class="btn-primary" @click="$emit('new-request')">
          <span>＋</span> {{ t("empty.newRequest") }}
          <span class="shortcut">Ctrl+N</span>
        </button>
        <button class="btn-secondary" @click="$emit('open-request')">
          <span>📂</span> {{ t("empty.openRequest") }}
          <span class="shortcut">Ctrl+O</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
@import "../../styles/common/emptyStateView.css";
</style>
