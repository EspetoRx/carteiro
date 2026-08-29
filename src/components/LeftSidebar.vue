<script setup lang="ts">
import type {
  LeftSidebarTab,
  HistoryItem,
  Workspace,
  Environment,
  SavedRequest,
} from "../types/sidebar";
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
  (e: "open-request", req: SavedRequest): void;
  (
    e: "delete-request",
    payload: { workspaceId: string; requestId: string },
  ): void;
  (e: "select-env", id: string): void;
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
  <div class="left-sidebar-wrapper">
    <nav class="activity-bar">
      <div class="activity-top">
        <button
          class="activity-icon-btn"
          :class="{ active: isOpen && activeTab === 'workspaces' }"
          title="Workspaces e Coleções"
          @click="handleIconClick('workspaces')"
        >
          📁
        </button>

        <button
          class="activity-icon-btn"
          :class="{ active: isOpen && activeTab === 'history' }"
          title="Histórico de Chamadas"
          @click="handleIconClick('history')"
        >
          🕒
        </button>

        <button
          class="activity-icon-btn"
          :class="{ active: isOpen && activeTab === 'environments' }"
          title="Environments & Variables"
          @click="handleIconClick('environments')"
        >
          🌐
        </button>
      </div>

      <button
        class="activity-icon-btn toggle-btn"
        :title="isOpen ? 'Retract Panel' : 'Expand Panel'"
        @click="emit('update:isOpen', !isOpen)"
      >
        {{ isOpen ? "◀" : "▶" }}
      </button>
    </nav>

    <aside class="left-panel" :class="{ open: isOpen }">
      <div class="panel-wrapper">
        <WorkspacesPanel
          v-if="activeTab === 'workspaces'"
          :workspaces="workspaces"
          :active-workspace-id="activeWorkspaceId"
          @select-workspace="emit('select-workspace', $event)"
          @create-workspace="emit('create-workspace', $event)"
          @delete-workspace="emit('delete-workspace', $event)"
          @create-folder="emit('create-folder', $event)"
          @delete-folder="emit('delete-folder', $event)"
          @open-request="emit('open-request', $event)"
          @delete-request="emit('delete-request', $event)"
        />

        <HistoryPanel
          v-else-if="activeTab === 'history'"
          :history="history"
          @select="emit('select-history', $event)"
          @clear="emit('clear-history')"
        />

        <EnvironmentsPanel
          v-else-if="activeTab === 'environments'"
          :environments="environments"
          :active-env-id="activeEnvId"
          @select-env="emit('select-env', $event)"
        />
      </div>
    </aside>
  </div>
</template>

<style scoped>
.left-sidebar-wrapper {
  display: flex;
  height: 100%;
  position: relative;
  z-index: 10;
}

.activity-bar {
  width: 44px;
  background-color: #181818;
  border-right: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
  flex-shrink: 0;
}

.activity-top {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.activity-icon-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 16px;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
}

.activity-icon-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-main);
}

.activity-icon-btn.active {
  background: rgba(14, 99, 156, 0.25);
  color: #61afef;
  border-left: 2px solid #0e639c;
}

.toggle-btn {
  font-size: 10px;
  color: var(--text-muted);
}

.left-panel {
  width: 0;
  opacity: 0;
  background-color: #252526;
  border-right: 1px solid transparent;
  overflow: hidden;
  transition:
    width 0.25s cubic-bezier(0.4, 0, 0.2, 1),
    opacity 0.2s ease,
    border-color 0.25s ease;
  flex-shrink: 0;
}

.left-panel.open {
  width: 260px;
  opacity: 1;
  border-right-color: var(--border-color);
}

.panel-wrapper {
  width: 260px;
  height: 100%;
}
</style>
