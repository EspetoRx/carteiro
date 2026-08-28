<script setup lang="ts">
import { ref } from "vue";
import type { Tab } from "../types/tab";

defineProps<{
  tabs: Tab[];
  activeTabId: string;
  getTabLabel: (tab: Tab) => string;
  isSidebarOpen: boolean;
}>();

const emit = defineEmits<{
  (e: "select", id: string): void;
  (e: "close", id: string, event: Event): void;
  (e: "add"): void;
  (e: "toggle-sidebar"): void;
}>();

const scrollContainer = ref<HTMLDivElement | null>(null);

// Permite rolar as abas horizontalmente com a rodinha do mouse
function handleWheel(e: WheelEvent) {
  if (scrollContainer.value) {
    scrollContainer.value.scrollLeft += e.deltaY;
  }
}
</script>

<template>
  <div class="tabs-bar">
    <!-- Área de rolagem das abas -->
    <div
      ref="scrollContainer"
      class="tabs-scroll-area"
      @wheel.prevent="handleWheel"
    >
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
          <span class="tab-title" :title="getTabLabel(tab)">
            {{ getTabLabel(tab) }}
          </span>

          <!-- Adicione o v-if aqui -->
          <button
            v-if="tabs.length > 1"
            class="tab-close-btn"
            @click="emit('close', tab.id, $event)"
            title="Fechar aba"
          >
            ✕
          </button>
        </div>

        <!-- Botão + mantido junto da lista -->
        <button class="add-tab-btn" @click="emit('add')" title="Nova Aba">
          +
        </button>
      </div>
    </div>

    <!-- Painel Fixo à Direita (Botão Code) -->
    <div class="tabs-right-actions">
      <button
        class="code-export-btn"
        :class="{ active: isSidebarOpen }"
        @click="emit('toggle-sidebar')"
        title="Exportar Código / cURL"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <polyline points="16 18 22 12 16 6"></polyline>
          <polyline points="8 6 2 12 8 18"></polyline>
        </svg>
        <span>&lt;/&gt; Code</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.tabs-bar {
  display: flex;
  align-items: center;
  background-color: #181818;
  border-bottom: 1px solid var(--border-color);
  position: relative;
  height: 44px; /* Aumentado ligeiramente para comportar a barra de rolagem */
  overflow: hidden;
}

/* Área rolável das abas */
.tabs-scroll-area {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  height: 100%;
  overflow-x: auto;

  /* Suporte Firefox para Scrollbar Fina */
  scrollbar-width: thin;
  scrollbar-color: #424242 #181818;
}

/* Personalização da Scrollbar Horizontal (Chrome / Edge / Safari / Tauri Webview) */
.tabs-scroll-area::-webkit-scrollbar {
  height: 5px;
}

.tabs-scroll-area::-webkit-scrollbar-track {
  background: #181818;
}

.tabs-scroll-area::-webkit-scrollbar-thumb {
  background: #424242;
  border-radius: 3px;
}

.tabs-scroll-area::-webkit-scrollbar-thumb:hover {
  background: #0e639c;
}

/* Lista interna flexível */
.tabs-list {
  display: flex;
  align-items: center;
  gap: 2px;
  padding-left: 4px;
  padding-right: 16px; /* Garante margem para o botão + não sumir no final da rolagem */
  height: 100%;
}

/* Estilo responsivo das Abas */
.tab-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  background-color: #2d2d2d;
  color: var(--text-muted);
  font-size: 12px;
  cursor: pointer;
  border-top-left-radius: 4px;
  border-top-right-radius: 4px;
  border: 1px solid transparent;
  border-bottom: none;

  flex-shrink: 1;
  min-width: 80px;
  max-width: 170px;
  height: 28px;

  transition:
    background-color 0.15s ease,
    color 0.15s ease;
  user-select: none;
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
  flex-shrink: 0;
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
  flex-shrink: 0;
}

.tab-close-btn:hover {
  background-color: rgba(255, 255, 255, 0.2);
  color: #fff;
}

/* Botão + com tamanho fixo */
.add-tab-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 16px;
  padding: 4px 10px;
  cursor: pointer;
  border-radius: 4px;
  flex-shrink: 0;
  margin-left: 4px;
}

.add-tab-btn:hover {
  color: var(--text-main);
  background-color: rgba(255, 255, 255, 0.08);
}

/* Painel fixo à direita onde fica o botão de exportar código */
.tabs-right-actions {
  display: flex;
  align-items: center;
  padding: 0 8px;
  background-color: #181818;
  flex-shrink: 0;
  z-index: 5;
  box-shadow: -6px 0 10px rgba(0, 0, 0, 0.4);
  height: 100%;
}

.code-export-btn {
  background: transparent;
  border: 1px solid transparent;
  color: var(--text-muted);
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: all 0.2s;
  white-space: nowrap;
}

.code-export-btn:hover {
  color: var(--text-main);
  background-color: rgba(255, 255, 255, 0.08);
}

.code-export-btn.active {
  color: #61afef;
  background-color: rgba(14, 99, 156, 0.2);
  border-color: #0e639c;
}
</style>
