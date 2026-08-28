<script setup lang="ts">
import { ref } from "vue";

// Componentes
import AppHeader from "./components/AppHeader.vue";
import TabBar from "./components/TabBar.vue";
import RequestBar from "./components/RequestBar.vue";
import RequestPanel from "./components/RequestPanel.vue";
import ResponsePanel from "./components/ResponsePanel.vue";
import ExportSidebar from "./components/ExportSidebar.vue";
import LeftSidebar from "./components/LeftSidebar.vue";

// Composables
import { useTabs } from "./composables/useTabs";
import { useHttpSender } from "./composables/useHttpSender";
import { useFileOperations } from "./composables/useFileOperations";
import { useHistory } from "./composables/useHistory";
import { useEnvironments } from "./composables/useEnvironments";

// Tipos
import type { HttpMethod } from "./types/http";
import type {
  LeftSidebarTab,
  HistoryItem,
  Workspace,
  SavedRequest,
} from "./types/sidebar";

// 1. Gerenciamento de Abas
const { tabs, activeTabId, activeTab, addNewTab, closeTab, getTabLabel } =
  useTabs();

// 2. Histórico e Envio de Requisições
const { clearHistory } = useHistory();
const { history, handleSend } = useHttpSender();

// 3. Ambientes de Desenvolvimento
const {
  environments,
  activeEnvId,
  addEnvironment,
  deleteEnvironment,
  addVariable,
  updateVariable,
  deleteVariable,
} = useEnvironments();

// 4. Operações de Arquivo
const { saveRequestToFile, openRequestFile } = useFileOperations();

// 5. Estados de Interface
const isSidebarOpen = ref(false);
const isLeftSidebarOpen = ref(true);
const leftSidebarTab = ref<LeftSidebarTab>("workspaces");

// Workspaces
const activeWorkspaceId = ref("default-ws");
const workspaces = ref<Workspace[]>([
  { id: "default-ws", name: "Meu Workspace", requests: [] },
]);

function onSelectHistory(item: HistoryItem) {
  addNewTab({
    method: item.method as HttpMethod,
    url: item.url,
    reqBody: item.reqBody || "",
    queryParams: item.queryParams
      ? JSON.parse(JSON.stringify(item.queryParams))
      : [],
    headerParams: item.headerParams
      ? JSON.parse(JSON.stringify(item.headerParams))
      : [],
    auth: item.auth ? JSON.parse(JSON.stringify(item.auth)) : { type: "none" },
  });
}

function onOpenSavedRequest(req: SavedRequest) {
  addNewTab({ name: req.name, method: req.method as HttpMethod, url: req.url });
}
</script>

<template>
  <div class="app-layout">
    <AppHeader
      @open="openRequestFile(addNewTab)"
      @save="saveRequestToFile(activeTab)"
    />

    <div class="main-body-container">
      <LeftSidebar
        v-model:active-tab="leftSidebarTab"
        v-model:is-open="isLeftSidebarOpen"
        :history="history"
        :workspaces="workspaces"
        :active-workspace-id="activeWorkspaceId"
        :environments="environments"
        :active-env-id="activeEnvId"
        @select-history="onSelectHistory"
        @clear-history="clearHistory"
        @select-workspace="activeWorkspaceId = $event"
        @open-request="onOpenSavedRequest"
        @select-env="activeEnvId = $event"
        @add-env="addEnvironment"
        @delete-env="deleteEnvironment"
        @add-variable="addVariable"
        @update-variable="updateVariable"
        @delete-variable="deleteVariable"
      />

      <div class="content-container">
        <TabBar
          :tabs="tabs"
          :active-tab-id="activeTabId"
          :get-tab-label="getTabLabel"
          :is-sidebar-open="isSidebarOpen"
          @select="activeTabId = $event"
          @close="closeTab"
          @add="addNewTab()"
          @toggle-sidebar="isSidebarOpen = !isSidebarOpen"
        />

        <div class="workspace-wrapper">
          <main class="main-content">
            <RequestBar
              v-model:method="activeTab.method"
              v-model:url="activeTab.url"
              :loading="activeTab.loading"
              @send="handleSend(activeTab)"
            />

            <RequestPanel
              v-model:body="activeTab.reqBody"
              v-model:queryParams="activeTab.queryParams"
              v-model:headerParams="activeTab.headerParams"
              v-model:auth="activeTab.auth"
              :method="activeTab.method"
            />

            <ResponsePanel
              :response="activeTab.response"
              :error="activeTab.errorMsg"
            />
          </main>

          <ExportSidebar
            :tab="activeTab"
            :is-open="isSidebarOpen"
            @close="isSidebarOpen = false"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<!-- <script setup lang="ts">
import { ref } from "vue";

// Componentes
import AppHeader from "./components/AppHeader.vue";
import TabBar from "./components/TabBar.vue";
import RequestBar from "./components/RequestBar.vue";
import RequestPanel from "./components/RequestPanel.vue";
import ResponsePanel from "./components/ResponsePanel.vue";
import ExportSidebar from "./components/ExportSidebar.vue";
import LeftSidebar from "./components/LeftSidebar.vue";

// Composables
import { useTabs } from "./composables/useTabs";
import { useHttpSender } from "./composables/useHttpSender";
import { useFileOperations } from "./composables/useFileOperations";
import { useHistory } from "./composables/useHistory";

// Tipos
import type { HttpMethod } from "./types/http";
import type {
  LeftSidebarTab,
  HistoryItem,
  Workspace,
  Environment,
  SavedRequest,
} from "./types/sidebar";

// 1. Gerenciamento de Abas
const { tabs, activeTabId, activeTab, addNewTab, closeTab, getTabLabel } =
  useTabs();

// 2. Histórico e Envio de Requisições
const { clearHistory } = useHistory();
const { history, handleSend } = useHttpSender();

// 3. Operações de Arquivo
const { saveRequestToFile, openRequestFile } = useFileOperations();

// 4. Estados de Interface
const isSidebarOpen = ref(false);
const isLeftSidebarOpen = ref(true);
const leftSidebarTab = ref<LeftSidebarTab>("workspaces");

// Workspaces e Environments
const activeWorkspaceId = ref("default-ws");
const workspaces = ref<Workspace[]>([
  { id: "default-ws", name: "Meu Workspace", requests: [] },
]);
const activeEnvId = ref("dev-env");
const environments = ref<Environment[]>([
  {
    id: "dev-env",
    name: "Development",
    variables: [
      {
        id: "1",
        key: "baseUrl",
        value: "https://api.example.com",
        enabled: true,
      },
    ],
  },
]);

function onSelectHistory(item: HistoryItem) {
  addNewTab({
    method: item.method as HttpMethod,
    url: item.url,
    reqBody: item.reqBody || "",
    queryParams: item.queryParams
      ? JSON.parse(JSON.stringify(item.queryParams))
      : [],
    headerParams: item.headerParams
      ? JSON.parse(JSON.stringify(item.headerParams))
      : [],
    auth: item.auth ? JSON.parse(JSON.stringify(item.auth)) : { type: "none" },
  });
}

function onOpenSavedRequest(req: SavedRequest) {
  addNewTab({ name: req.name, method: req.method as HttpMethod, url: req.url });
}
</script>

<template>
  <div class="app-layout">
    <AppHeader
      @open="openRequestFile(addNewTab)"
      @save="saveRequestToFile(activeTab)"
    />

    <div class="main-body-container">
      <LeftSidebar
        v-model:active-tab="leftSidebarTab"
        v-model:is-open="isLeftSidebarOpen"
        :history="history"
        :workspaces="workspaces"
        :active-workspace-id="activeWorkspaceId"
        :environments="environments"
        :active-env-id="activeEnvId"
        @select-history="onSelectHistory"
        @clear-history="clearHistory"
        @select-workspace="activeWorkspaceId = $event"
        @open-request="onOpenSavedRequest"
        @select-env="activeEnvId = $event"
      />

      <div class="content-container">
        <TabBar
          :tabs="tabs"
          :active-tab-id="activeTabId"
          :get-tab-label="getTabLabel"
          :is-sidebar-open="isSidebarOpen"
          @select="activeTabId = $event"
          @close="closeTab"
          @add="addNewTab()"
          @toggle-sidebar="isSidebarOpen = !isSidebarOpen"
        />

        <div class="workspace-wrapper">
          <main class="main-content">
            <RequestBar
              v-model:method="activeTab.method"
              v-model:url="activeTab.url"
              :loading="activeTab.loading"
              @send="handleSend(activeTab)"
            />

            <RequestPanel
              v-model:body="activeTab.reqBody"
              v-model:queryParams="activeTab.queryParams"
              v-model:headerParams="activeTab.headerParams"
              v-model:auth="activeTab.auth"
              :method="activeTab.method"
            />

            <ResponsePanel
              :response="activeTab.response"
              :error="activeTab.errorMsg"
            />
          </main>

          <ExportSidebar
            :tab="activeTab"
            :is-open="isSidebarOpen"
            @close="isSidebarOpen = false"
          />
        </div>
      </div>
    </div>
  </div>
</template> -->

<style>
:root {
  --bg-dark: #1e1e1e;
  --bg-card: #252526;
  --border-color: #3c3c3c;
  --text-main: #ffffff;
  --text-muted: #aaaaaa;
}

html,
body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  background-color: var(--bg-dark);
  color: var(--text-main);
  font-family:
    -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  overflow: hidden;
}

#app {
  height: 100%;
}

.app-layout {
  display: flex;
  flex-direction: column;
  height: 100vh;
  width: 100vw;
  min-width: 900px;
}

.main-body-container {
  display: flex;
  flex: 1;
  min-height: 0;
}

.content-container {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

.workspace-wrapper {
  display: flex;
  flex: 1;
  min-height: 0;
}

.main-content {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
  min-width: 0;
  overflow-y: auto;
}

/* Estilos Globais de Sub-Abas */
.tabs {
  display: flex;
  gap: 4px;
  border-bottom: 1px solid var(--border-color);
  margin-bottom: 12px;
}

.tabs button {
  background: transparent;
  border: none;
  color: var(--text-muted);
  padding: 8px 16px;
  font-size: 13px;
  cursor: pointer;
  border-bottom: 2px solid transparent;
}

.tabs button.active {
  color: var(--text-main);
  border-bottom-color: #0e639c;
}
</style>
