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

        <button class="add-tab-btn" @click="emit('add')" title="New">+</button>
      </div>
    </div>

    <!-- Painel Fixo à Direita (Botão Code) -->
    <div class="tabs-right-actions">
      <button
        class="code-export-btn"
        :class="{ active: isSidebarOpen }"
        @click="emit('toggle-sidebar')"
        title="Export Code / cURL"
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
@import "./../styles/tabbar/tab-bar.css";
</style>
