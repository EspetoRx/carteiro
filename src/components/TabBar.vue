<script setup lang="ts">
import type { Tab } from "../types/tab";

defineProps<{
  tabs: Tab[];
  activeTabId: string;
  getTabLabel: (tab: Tab) => string;
}>();

const emit = defineEmits<{
  (e: "select", id: string): void;
  (e: "close", id: string, event: Event): void;
  (e: "add"): void;
}>();
</script>

<template>
  <div class="tabs-bar">
    <div class="tabs-list">
      <div
        v-for="tab in tabs"
        :key="tab.id"
        class="tab-item"
        :class="{ active: tab.id === activeTabId }"
        @click="emit('select', tab.id)"
      >
        <span class="tab-method-badge" :class="tab.method.toLowerCase()">
          {{ tab.method }}
        </span>
        <span class="tab-title">{{ getTabLabel(tab) }}</span>
        <button
          class="tab-close-btn"
          @click="emit('close', tab.id, $event)"
          title="Fechar aba"
        >
          ✕
        </button>
      </div>
    </div>

    <button class="add-tab-btn" @click="emit('add')" title="Nova Aba">+</button>
  </div>
</template>

<style scoped>
.tabs-bar {
  display: flex;
  align-items: center;
  background-color: #181818;
  border-bottom: 1px solid var(--border-color);
  padding: 0 8px;
  overflow-x: auto;
}

.tabs-list {
  display: flex;
  gap: 2px;
  overflow-x: auto;
}

.tab-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background-color: #2d2d2d;
  color: var(--text-muted);
  font-size: 12px;
  cursor: pointer;
  border-top-left-radius: 4px;
  border-top-right-radius: 4px;
  border: 1px solid transparent;
  border-bottom: none;
  max-width: 200px;
  min-width: 120px;
  transition: all 0.15s ease;
}

.tab-item:hover {
  background-color: #383838;
  color: var(--text-main);
}

.tab-item.active {
  background-color: var(--bg-dark);
  color: var(--text-main);
  border-color: var(--border-color);
  border-top: 2px solid #0e639c;
}

.tab-title {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

.tab-method-badge {
  font-size: 10px;
  font-weight: bold;
}

.tab-method-badge.get {
  color: #61afef;
}
.tab-method-badge.post {
  color: #98c379;
}
.tab-method-badge.put {
  color: #e5c07b;
}
.tab-method-badge.delete {
  color: #e06c75;
}
.tab-method-badge.patch {
  color: #d19a66;
}

.tab-close-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 10px;
  cursor: pointer;
  border-radius: 50%;
  width: 16px;
  height: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tab-close-btn:hover {
  background-color: rgba(255, 255, 255, 0.2);
  color: #fff;
}

.add-tab-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 16px;
  padding: 4px 10px;
  cursor: pointer;
  border-radius: 4px;
}

.add-tab-btn:hover {
  color: var(--text-main);
  background-color: rgba(255, 255, 255, 0.08);
}
</style>
