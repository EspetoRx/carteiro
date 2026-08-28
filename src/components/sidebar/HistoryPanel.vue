<script setup lang="ts">
import { ref, computed } from "vue";
import type { HistoryItem } from "../../types/sidebar";

const props = defineProps<{
  history: HistoryItem[];
}>();

const emit = defineEmits<{
  (e: "select", item: HistoryItem): void;
  (e: "clear"): void;
}>();

const searchQuery = ref("");

const filteredHistory = computed(() => {
  if (!searchQuery.value.trim()) return props.history;
  const q = searchQuery.value.toLowerCase();
  return props.history.filter(
    (item) =>
      item.url.toLowerCase().includes(q) ||
      item.method.toLowerCase().includes(q),
  );
});

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
</script>

<template>
  <div class="panel-container">
    <div class="panel-header">
      <span class="panel-title">Histórico</span>
      <button
        v-if="history.length > 0"
        class="icon-btn-danger"
        title="Limpar Histórico"
        @click="emit('clear')"
      >
        🗑️
      </button>
    </div>

    <!-- Busca no Histórico -->
    <div class="search-box">
      <input
        v-model="searchQuery"
        type="text"
        placeholder="Filtrar histórico..."
        class="search-input"
      />
    </div>

    <!-- Lista de Requisições Passadas -->
    <div class="panel-list">
      <div v-if="filteredHistory.length === 0" class="empty-state">
        {{ searchQuery ? "Nenhum resultado." : "Nenhum histórico recente." }}
      </div>

      <div
        v-for="item in filteredHistory"
        :key="item.id"
        class="history-item"
        @click="emit('select', item)"
      >
        <div class="item-main">
          <span class="method-badge" :class="item.method.toLowerCase()">
            {{ item.method }}
          </span>
          <span class="url-text" :title="item.url">{{
            item.url || "Sem URL"
          }}</span>
        </div>
        <div class="item-meta">
          <span
            v-if="item.status"
            class="status-badge"
            :class="item.status < 400 ? 'success' : 'error'"
          >
            {{ item.status }}
          </span>
          <span class="time-text">{{ formatTime(item.timestamp) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.panel-container {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border-color);
}

.panel-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: var(--text-muted);
}

.icon-btn-danger {
  background: transparent;
  border: none;
  cursor: pointer;
  font-size: 12px;
  opacity: 0.7;
}

.icon-btn-danger:hover {
  opacity: 1;
}

.search-box {
  padding: 8px 10px;
}

.search-input {
  width: 100%;
  background: #1e1e1e;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  padding: 5px 8px;
  color: var(--text-main);
  font-size: 12px;
  outline: none;
}

.search-input:focus {
  border-color: #0e639c;
}

.panel-list {
  flex: 1;
  overflow-y: auto;
  padding: 4px 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.empty-state {
  padding: 20px;
  text-align: center;
  font-size: 12px;
  color: var(--text-muted);
}

.history-item {
  padding: 8px 10px;
  border-radius: 4px;
  background: #252526;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
  transition: background 0.15s;
}

.history-item:hover {
  background: #2a2d2e;
}

.item-main {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow: hidden;
}

.method-badge {
  font-size: 10px;
  font-weight: bold;
  flex-shrink: 0;
}
.method-badge.get {
  color: #61afef;
}
.method-badge.post {
  color: #98c379;
}
.method-badge.put {
  color: #e5c07b;
}
.method-badge.delete {
  color: #e06c75;
}
.method-badge.patch {
  color: #d19a66;
}

.url-text {
  font-size: 12px;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

.item-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10px;
  color: var(--text-muted);
}

.status-badge {
  font-weight: bold;
}
.status-badge.success {
  color: #4caf50;
}
.status-badge.error {
  color: #f44336;
}

/* Container do campo de busca */
.search-box {
  padding: 8px 10px;
  width: 100%;
  box-sizing: border-box; /* Garante que o padding fique dentro da sidebar */
}

/* O input de filtragem */
.search-input {
  width: 100%;
  box-sizing: border-box; /* Impede que a borda e o padding estourem o tamanho */
  background: #1e1e1e;
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 6px 8px;
  border-radius: 4px;
  font-size: 12px;
  outline: none;
}

.history-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  overflow-x: hidden; /* Evita rolagem horizontal indesejada */
  box-sizing: border-box;
}
</style>
