<script setup lang="ts">
import type { HttpMethod } from "../types/http";
import type {
  LeftSidebarTab,
  HistoryItem,
  Workspace,
  Environment,
  SavedRequest,
} from "../types/sidebar";
import type { Tab } from "../types/tab";
import HistoryPanel from "./sidebar/HistoryPanel.vue";
import WorkspacesPanel from "./sidebar/WorkspacesPanel.vue";
import EnvironmentsPanel from "./sidebar/EnvironmentsPanel.vue";

const props = defineProps<{
  activeTab: LeftSidebarTab;
  isOpen: boolean;
  history: HistoryItem[];
  workspaces: Workspace[];
  activeWorkspaceId: string;
  environments: Environment[];
  activeEnvId: string;
  tabs: Tab[]; // Recebe as abas abertas
}>();

const emit = defineEmits<{
  (e: "update:activeTab", tab: LeftSidebarTab): void;
  (e: "update:isOpen", isOpen: boolean): void;
  (e: "select-history", item: HistoryItem): void;
  (e: "clear-history"): void;
  (e: "select-workspace", id: string): void;
  (e: "create-workspace", name: string): void;
  (e: "delete-workspace", id: string): void;
  (
    e: "create-folder",
    payload: { workspaceId: string; parentId: string | null; name: string },
  ): void;
  (
    e: "delete-folder",
    payload: { workspaceId: string; folderId: string },
  ): void;
  (
    e: "create-request",
    payload: {
      workspaceId: string;
      folderId: string | null;
      name: string;
      method: HttpMethod;
    },
  ): void;
  (e: "open-request", req: SavedRequest): void;
  (
    e: "delete-request",
    payload: { workspaceId: string; requestId: string },
  ): void;
  (e: "select-env", id: string): void;
  (e: "import-workspace", workspace: Workspace): void;
}>();

function handleIconClick(tab: LeftSidebarTab) {
  if (props.activeTab === tab && props.isOpen) {
    emit("update:isOpen", false);
  } else {
    emit("update:activeTab", tab);
    emit("update:isOpen", true);
  }
}
</script>

<template>
  <aside class="left-sidebar-container">
    <!-- Barra de ícones lateral (SEMPRE VISÍVEL) -->
    <div class="sidebar-icon-bar">
      <button
        class="icon-btn"
        :class="{ active: isOpen && activeTab === 'workspaces' }"
        title="Workspaces"
        @click="handleIconClick('workspaces')"
      >
        📂
      </button>
      <button
        class="icon-btn"
        :class="{ active: isOpen && activeTab === 'environments' }"
        title="Environments"
        @click="handleIconClick('environments')"
      >
        🌍
      </button>
      <button
        class="icon-btn"
        :class="{ active: isOpen && activeTab === 'history' }"
        title="History"
        @click="handleIconClick('history')"
      >
        🕒
      </button>
    </div>

    <!-- Painel expansível (Aparece apenas quando isOpen é true) -->
    <div v-if="isOpen" class="sidebar-content-panel">
      <!-- Dentro de LeftSidebar.vue -->
      <WorkspacesPanel
        v-if="activeTab === 'workspaces'"
        :workspaces="workspaces"
        :active-workspace-id="activeWorkspaceId"
        :tabs="tabs"
        @select-workspace="emit('select-workspace', $event)"
        @create-workspace="emit('create-workspace', $event)"
        @delete-workspace="emit('delete-workspace', $event)"
        @create-folder="emit('create-folder', $event)"
        @delete-folder="emit('delete-folder', $event)"
        @create-request="emit('create-request', $event)"
        @open-request="emit('open-request', $event)"
        @delete-request="emit('delete-request', $event)"
        @import-workspace="emit('import-workspace', $event)"
      />

      <EnvironmentsPanel
        v-if="activeTab === 'environments'"
        :environments="environments"
        :active-env-id="activeEnvId"
        @select-env="emit('select-env', $event)"
      />

      <HistoryPanel
        v-if="activeTab === 'history'"
        :history="history"
        @select="emit('select-history', $event)"
        @clear="emit('clear-history')"
      />
    </div>
  </aside>
</template>

<style scoped>
.left-sidebar-container {
  display: flex;
  height: 100%;
  background-color: var(--bg-card, #252526);
  border-right: 1px solid var(--border-color, #3c3c3c);
  z-index: 10;
}

.sidebar-icon-bar {
  width: 48px;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 8px;
  gap: 8px;
  border-right: 1px solid var(--border-color, #3c3c3c);
  background-color: #181818;
}

.icon-btn {
  background: transparent;
  border: none;
  color: var(--text-muted, #aaa);
  width: 36px;
  height: 36px;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
}

.icon-btn:hover {
  color: var(--text-main, #fff);
  background-color: rgba(255, 255, 255, 0.05);
}

.icon-btn.active {
  color: var(--text-main, #fff);
  background-color: rgba(255, 255, 255, 0.1);
}

.sidebar-content-panel {
  width: 260px;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow-y: auto;
  background-color: var(--bg-card, #252526);
}
</style>
