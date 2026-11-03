<!-- src/components/app/EmptyStateView.vue -->
<script setup lang="ts">
import { useI18n } from "../../i18n";
import { PhPlus, PhFolderOpen } from "@phosphor-icons/vue";
import { formatShortcut, getShortcutBinding } from "../../utils/settings/shortcuts";

const { t } = useI18n();
const platform = navigator.platform.toLowerCase().startsWith("mac")
  ? "macos"
  : navigator.platform.toLowerCase().startsWith("win")
    ? "windows"
    : "linux";
const shortcut = (id: string) =>
  formatShortcut(getShortcutBinding(id, platform), platform);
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
        <button id="empty-new-request" class="btn-primary" :aria-label="t('empty.newRequest')" @click="$emit('new-request')">
          <span class="linha-alinhada">
            <span><PhPlus :size="18" weight="regular" /></span>
            {{ t("empty.newRequest") }}</span
          >
          <span class="shortcut-white">{{ shortcut("new-request") }}</span>
        </button>
        <button class="btn-secondary" @click="$emit('open-request')">
          <span class="linha-alinhada">
            <span><PhFolderOpen :size="18" weight="regular" /></span>
            {{ t("empty.openRequest") }}</span
          >
          <span class="shortcut">{{ shortcut("open-request") }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
@import "../../styles/app/empty-state-view.css";
</style>
