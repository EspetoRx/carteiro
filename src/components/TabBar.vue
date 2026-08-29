<script setup lang="ts">
import { ref, nextTick } from "vue";
import type { Tab } from "../types/tab";

const props = defineProps<{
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
  (e: "rename", payload: { id: string; name: string }): void;
}>();

const scrollContainer = ref<HTMLDivElement | null>(null);

// Estado para edição do nome da aba
const editingTabId = ref<string | null>(null);
const editingTitle = ref<string>("");
const titleInputRef = ref<HTMLInputElement | null>(null);

function handleWheel(e: WheelEvent) {
  if (scrollContainer.value) {
    scrollContainer.value.scrollLeft += e.deltaY;
  }
}

function startEditing(tab: Tab) {
  editingTabId.value = tab.id;
  editingTitle.value = props.getTabLabel(tab);
  nextTick(() => {
    titleInputRef.value?.focus();
    titleInputRef.value?.select();
  });
}

function saveTitle(id: string) {
  if (!editingTabId.value) return;
  const trimmed = editingTitle.value.trim();
  if (trimmed) {
    emit("rename", { id, name: trimmed });
  }
  editingTabId.value = null;
}

function cancelEditing() {
  editingTabId.value = null;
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
          <!-- Indicador visual de item salvo na Collection -->
          <span
            v-if="tab.savedRequestId"
            class="collection-indicator"
            title="Vinculado à Collection"
          ></span>

          <span class="tab-method-badge" :class="tab.method.toLowerCase()">
            {{ tab.method }}
          </span>

          <!-- Campo de Edição do Título (Inline) -->
          <input
            v-if="editingTabId === tab.id"
            ref="titleInputRef"
            v-model="editingTitle"
            class="tab-title-input"
            @keyup.enter="saveTitle(tab.id)"
            @keyup.esc="cancelEditing"
            @blur="saveTitle(tab.id)"
            @click.stop
          />

          <!-- Título Normal com Duplo Clique -->
          <span
            v-else
            class="tab-title"
            :title="getTabLabel(tab)"
            @dblclick.stop="startEditing(tab)"
          >
            {{ getTabLabel(tab) }}
          </span>

          <button
            v-if="tabs.length > 1"
            class="tab-close-btn"
            @click="emit('close', tab.id, $event)"
            title="Fechar aba"
          >
            ✕
          </button>
        </div>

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
  height: 44px;
  overflow: hidden;
}

.tabs-scroll-area {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  height: 100%;
  overflow-x: auto;
  scrollbar-width: thin;
  scrollbar-color: #424242 #181818;
}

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

.tabs-list {
  display: flex;
  align-items: center;
  gap: 2px;
  padding-left: 4px;
  padding-right: 16px;
  height: 100%;
}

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

.tab-title-input {
  flex: 1;
  min-width: 0;
  background: #1e1e1e;
  border: 1px solid #0e639c;
  color: var(--text-main);
  font-size: 11px;
  padding: 1px 4px;
  border-radius: 3px;
  outline: none;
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

.collection-indicator {
  width: 6px;
  height: 6px;
  background-color: #61afef; /* Cor da bolinha (pode ajustar para combinar com o tema) */
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 0 4px rgba(97, 175, 239, 0.6);
}
</style>
