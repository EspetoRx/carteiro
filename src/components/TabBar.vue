<script setup lang="ts">
import { ref, nextTick, onMounted, onBeforeUnmount, computed } from "vue";
import type { Tab } from "../types/tab";
import { getCollectionColor } from "../utils/collectionColors";

const props = defineProps<{
  tabs: Tab[];
  activeTabId: string;
  getTabLabel: (tab: Tab) => string;
  isSidebarOpen: boolean;
}>();

const emit = defineEmits<{
  (e: "select", id: string): void;
  (e: "close", id: string, event: Event): void;
  (e: "save-tab", id: string): void;
  (e: "add"): void;
  (e: "toggle-sidebar"): void;
  (e: "rename", payload: { id: string; name: string }): void;
}>();

const scrollContainer = ref<HTMLDivElement | null>(null);
const contextMenu = ref<{ tabId: string | null; x: number; y: number }>({
  tabId: null,
  x: 0,
  y: 0,
});

const activeTab = computed(() => {
  return (
    props.tabs.find((tab) => tab.id === props.activeTabId) || props.tabs[0]
  );
});

const requestProgress = computed(() => {
  if (!activeTab.value) return 0;
  return activeTab.value.progress || 0;
});

const requestProgressState = computed(() => {
  if (!activeTab.value) return "idle";
  return activeTab.value.progressState || "idle";
});

// Estado para edição do nome da aba
const editingTabId = ref<string | null>(null);
const editingTitle = ref<string>("");
const titleInputRef = ref<HTMLInputElement | null>(null);

function handleWheel(e: WheelEvent) {
  if (scrollContainer.value) {
    scrollContainer.value.scrollLeft += e.deltaY;
  }
}

function openContextMenu(tab: Tab, event: MouseEvent) {
  event.preventDefault();
  event.stopPropagation();

  emit("select", tab.id);
  contextMenu.value = {
    tabId: tab.id,
    x: event.clientX,
    y: event.clientY,
  };
}

function closeContextMenu() {
  contextMenu.value.tabId = null;
}

function handleSaveTab() {
  if (!contextMenu.value.tabId) return;
  emit("save-tab", contextMenu.value.tabId);
  closeContextMenu();
}

function handleCloseTab() {
  if (!contextMenu.value.tabId) return;
  emit("close", contextMenu.value.tabId, new Event("context-menu-close"));
  closeContextMenu();
}

function handleTabClick(tab: Tab, event: MouseEvent) {
  if (event.button !== 0) return;
  emit("select", tab.id);
}

function handleContextMenu(tab: Tab, event: MouseEvent) {
  openContextMenu(tab, event);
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

onMounted(() => {
  document.addEventListener("click", closeContextMenu);
});

onBeforeUnmount(() => {
  document.removeEventListener("click", closeContextMenu);
});
</script>

<template>
  <div class="tabs-shell">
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
            @click="handleTabClick(tab, $event)"
            @contextmenu.prevent="handleContextMenu(tab, $event)"
          >
            <!-- Indicador visual de item salvo na Collection -->
            <span
              v-if="tab.savedRequestId"
              class="collection-indicator"
              :style="{
                backgroundColor: getCollectionColor(tab.savedRequestId),
                boxShadow: `0 0 6px ${getCollectionColor(tab.savedRequestId)}`,
              }"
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
              @click.stop="emit('close', tab.id, $event)"
              title="Close tab"
            >
              ✕
            </button>
          </div>

          <button class="add-tab-btn" @click="emit('add')" title="New tab">
            +
          </button>
        </div>
      </div>

      <div
        v-if="contextMenu.tabId"
        class="tab-context-menu"
        :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
        @click.stop
      >
        <button class="context-menu-item" @click="handleSaveTab">
          <svg class="context-menu-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M15 3h3.5A1.5 1.5 0 0 1 20 4.5v15A1.5 1.5 0 0 1 18.5 21h-13A1.5 1.5 0 0 1 4 19.5v-15A1.5 1.5 0 0 1 5.5 3H9v6h6V3Zm-1 0v6H10V3h4ZM8 13h8v7H8v-7Zm1 1.5v4h6v-4H9Z"
              fill="none"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          <span>Save request</span>
        </button>
        <button class="context-menu-item" @click="handleCloseTab">
          <svg class="context-menu-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M18.3 5.71 13.41 10.6l4.89 4.89a1 1 0 1 1-1.41 1.41L12 12l-4.89 4.89a1 1 0 1 1-1.41-1.41L10.59 10.6 5.7 5.71A1 1 0 0 1 7.11 4.3L12 9.19l4.89-4.89a1 1 0 0 1 1.41 1.41Z"
              fill="currentColor"
            />
          </svg>
          <span>Close tab</span>
        </button>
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

    <div
      class="tabs-progress"
      :class="requestProgressState"
      :style="{
        visibility:
          requestProgress > 0 || requestProgressState !== 'idle'
            ? 'visible'
            : 'hidden',
      }"
    >
      <div
        class="tabs-progress__bar"
        :style="{ width: `${requestProgress}%` }"
      ></div>
    </div>
  </div>
</template>

<style scoped>
@import "./../styles/tabbar/tab-bar.css";
</style>
