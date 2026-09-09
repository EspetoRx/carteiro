<!-- src/components/sidebar/LeftSidebar.vue -->
<script setup lang="ts">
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
import FlowsPanel from "./sidebar/FlowsPanel.vue";

const props = defineProps<{
  activeTab: LeftSidebarTab;
  isOpen: boolean;
  history: HistoryItem[];
  workspaces: Workspace[];
  activeWorkspaceId: string;
  environments: Environment[];
  activeEnvId: string;
  tabs: Tab[];
  initialFlowId?: string; // Certifique-se de que esta prop existe
  initialRequestId?: string; // Adicionar prop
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
      method: any;
    },
  ): void;
  (e: "open-request", req: SavedRequest): void;
  (
    e: "delete-request",
    payload: { workspaceId: string; requestId: string },
  ): void;
  (e: "select-env", id: string): void;
  (e: "open-flow", flowId: string): void;
  (e: "import-workspace", workspace: Workspace): void;
  (e: "close-tab", tabId: string): void; // Adicionado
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
    <div class="sidebar-icon-bar">
      <button
        class="icon-btn"
        :class="{ active: isOpen && activeTab === 'workspaces' }"
        :aria-pressed="isOpen && activeTab === 'workspaces'"
        title="Workspaces"
        @click="handleIconClick('workspaces')"
      >
        📂
      </button>
      <button
        class="icon-btn"
        :class="{ active: isOpen && activeTab === 'environments' }"
        :aria-pressed="isOpen && activeTab === 'environments'"
        title="Environments"
        @click="handleIconClick('environments')"
      >
        🌍
      </button>
      <button
        class="icon-btn"
        :class="{ active: isOpen && activeTab === 'flows' }"
        :aria-pressed="isOpen && activeTab === 'flows'"
        title="Runs & Flows"
        @click="handleIconClick('flows')"
      >
        ▶
      </button>
      <button
        class="icon-btn"
        :class="{ active: isOpen && activeTab === 'history' }"
        :aria-pressed="isOpen && activeTab === 'history'"
        title="History"
        @click="handleIconClick('history')"
      >
        🕒
      </button>
    </div>

    <div v-if="isOpen" class="sidebar-content-panel">
      <WorkspacesPanel
        v-if="activeTab === 'workspaces'"
        :workspaces="workspaces"
        :active-workspace-id="activeWorkspaceId"
        :initial-request-id="initialRequestId"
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

      <FlowsPanel
        v-if="activeTab === 'flows'"
        :workspaces="workspaces"
        :active-workspace-id="activeWorkspaceId"
        :compact="true"
        :initial-flow-id="initialFlowId"
        :tabs="tabs"
        @open-flow="emit('open-flow', $event)"
        @close-tab="emit('close-tab', $event)"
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
@import "./../styles/components/left-sidebar.css";
</style>
