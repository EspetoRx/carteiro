<script setup lang="ts">
import { ref, computed, watch } from "vue";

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
  SavedRequest,
} from "./types/sidebar";

// Chaves para persistência no localStorage do Carteiro
const STORAGE_KEY = "carteiro_workspaces_data";
const ACTIVE_WORKSPACE_KEY = "carteiro_active_workspace_id";

// 1. Gerenciamento de Abas
const {
  tabs,
  activeTabId,
  activeTab,
  addNewTab,
  closeTab,
  getTabLabel,
  renameTab,
} = useTabs();

// 2. Histórico e Envio de Requisições
const { clearHistory } = useHistory();
const { history, handleSend } = useHttpSender();

// Estado inicial padrão de workspaces caso o localStorage esteja vazio
const defaultWorkspaces: Workspace[] = [
  {
    id: "default-ws",
    name: "Default Workspace",
    folders: [],
    requests: [],
    activeEnvId: null,
    environments: [
      {
        id: "env-global",
        name: "Global",
        variables: [
          {
            id: "1",
            key: "baseUrl",
            value: "https://api.example.com",
            enabled: true,
          },
        ],
      },
    ],
  },
];

// Carrega dados salvos do localStorage ou usa o padrão
const savedData = localStorage.getItem(STORAGE_KEY);
const workspaces = ref<Workspace[]>(
  savedData ? JSON.parse(savedData) : defaultWorkspaces,
);

// 3. Workspaces & Ambientes Específicos por Workspace
const savedActiveWorkspaceId = localStorage.getItem(ACTIVE_WORKSPACE_KEY);
const initialWorkspaceId =
  savedActiveWorkspaceId &&
  workspaces.value.some((w) => w.id === savedActiveWorkspaceId)
    ? savedActiveWorkspaceId
    : workspaces.value[0]?.id || "default-ws";

const activeWorkspaceId = ref<string>(initialWorkspaceId);

// Sincroniza o workspace ativo com o localStorage sempre que mudar
watch(activeWorkspaceId, (newId) => {
  if (newId) {
    localStorage.setItem(ACTIVE_WORKSPACE_KEY, newId);
  }
});

// Sincroniza automaticamente alterações de workspaces, pastas e requisições com o localStorage
watch(
  workspaces,
  (newValue) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newValue));
  },
  { deep: true },
);

// Sincroniza em tempo real as alterações da aba ativa diretamente na requisição salva correspondente
watch(
  activeTab,
  (newTab) => {
    if (!newTab || !newTab.savedRequestId) return;

    for (const ws of workspaces.value) {
      const savedReq = ws.requests.find((r) => r.id === newTab.savedRequestId);
      if (savedReq) {
        savedReq.name = newTab.name;
        savedReq.method = newTab.method;
        savedReq.url = newTab.url;
        savedReq.reqBody = newTab.reqBody;
        savedReq.queryParams = JSON.parse(JSON.stringify(newTab.queryParams));
        savedReq.headerParams = JSON.parse(JSON.stringify(newTab.headerParams));
        savedReq.auth = JSON.parse(JSON.stringify(newTab.auth));
        break;
      }
    }
  },
  { deep: true },
);

// Workspace Ativo
const activeWorkspace = computed(() => {
  return (
    workspaces.value.find((w) => w.id === activeWorkspaceId.value) ||
    workspaces.value[0]
  );
});

// Ambientes do Workspace Ativo
const environments = computed(() => activeWorkspace.value?.environments || []);

const activeEnvId = computed({
  get: () => activeWorkspace.value?.activeEnvId || "",
  set: (id: string) => {
    if (activeWorkspace.value) {
      activeWorkspace.value.activeEnvId = id;
    }
  },
});

// Mapeia variáveis do ambiente selecionado dentro do Workspace
const activeEnvVariables = computed(() => {
  const currentEnv = environments.value.find((e) => e.id === activeEnvId.value);
  if (!currentEnv) return {};

  return currentEnv.variables
    .filter((v) => v.enabled)
    .reduce<Record<string, string>>((acc, curr) => {
      acc[curr.key] = curr.value;
      return acc;
    }, {});
});

// Ações do Workspace
function handleCreateWorkspace(name: string) {
  const newWs: Workspace = {
    id: `ws-${Date.now()}`,
    name,
    folders: [],
    requests: [],
    activeEnvId: null,
    environments: [],
  };
  workspaces.value.push(newWs);
  activeWorkspaceId.value = newWs.id;
}

function handleDeleteWorkspace(id: string) {
  if (workspaces.value.length <= 1) return;
  workspaces.value = workspaces.value.filter((w) => w.id !== id);
  if (activeWorkspaceId.value === id) {
    activeWorkspaceId.value = workspaces.value[0].id;
  }
}

function handleCreateFolder({
  workspaceId,
  parentId,
  name,
}: {
  workspaceId: string;
  parentId: string | null;
  name: string;
}) {
  const ws = workspaces.value.find((w) => w.id === workspaceId);
  if (ws) {
    ws.folders.push({
      id: `folder-${Date.now()}`,
      name,
      parentId,
    });
  }
}

function handleDeleteFolder({
  workspaceId,
  folderId,
}: {
  workspaceId: string;
  folderId: string;
}) {
  const ws = workspaces.value.find((w) => w.id === workspaceId);
  if (ws) {
    ws.folders = ws.folders.filter(
      (f) => f.id !== folderId && f.parentId !== folderId,
    );
    ws.requests = ws.requests.filter((r) => r.folderId !== folderId);
  }
}

function handleCreateRequest({
  workspaceId,
  folderId,
  name,
  method,
}: {
  workspaceId: string;
  folderId: string | null;
  name: string;
  method: HttpMethod;
}) {
  const ws = workspaces.value.find((w) => w.id === workspaceId);
  if (ws) {
    const newReq: SavedRequest = {
      id: `req-${Date.now()}`,
      folderId,
      name,
      method,
      url: "",
      reqBody: "",
      queryParams: [],
      headerParams: [],
      auth: { type: "none" },
    };
    ws.requests.push(newReq);

    addNewTab({
      name: newReq.name,
      method: newReq.method,
      url: newReq.url,
      reqBody: newReq.reqBody,
      savedRequestId: newReq.id,
      queryParams: newReq.queryParams,
      headerParams: newReq.headerParams,
      auth: newReq.auth,
    });
  }
}

function handleDeleteRequest({
  workspaceId,
  requestId,
}: {
  workspaceId: string;
  requestId: string;
}) {
  const ws = workspaces.value.find((w) => w.id === workspaceId);
  if (ws) {
    ws.requests = ws.requests.filter((r) => r.id !== requestId);
  }
}

// 4. Operações de Arquivo
const { saveRequestToFile, openRequestFile } = useFileOperations();

// 5. Estados de Interface
const isSidebarOpen = ref(false);
const isLeftSidebarOpen = ref(true);
const leftSidebarTab = ref<LeftSidebarTab>("workspaces");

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
  addNewTab({
    name: req.name,
    method: req.method as HttpMethod,
    url: req.url || "",
    reqBody: req.reqBody || "",
    savedRequestId: req.id,
    queryParams: req.queryParams
      ? JSON.parse(JSON.stringify(req.queryParams))
      : [],
    headerParams: req.headerParams
      ? JSON.parse(JSON.stringify(req.headerParams))
      : [],
    auth: req.auth ? JSON.parse(JSON.stringify(req.auth)) : { type: "none" },
  });
}

function closeAllTabs() {
  [...tabs.value].forEach((tab) => closeTab(tab.id));
}

// Adicione esta função no App.vue
function handleImportWorkspace(importedWorkspace: Workspace) {
  workspaces.value.push(importedWorkspace);
  activeWorkspaceId.value = importedWorkspace.id;
}
</script>

<template>
  <div class="app-layout">
    <AppHeader
      :tab-count="tabs.length"
      @new-tab="addNewTab()"
      @close-tab="closeTab(activeTabId)"
      @close-all-tabs="closeAllTabs"
      @open="openRequestFile(addNewTab)"
      @save="saveRequestToFile(activeTab)"
    />

    <div class="main-body-container">
      <!-- Dentro de App.vue -->
      <LeftSidebar
        v-model:active-tab="leftSidebarTab"
        v-model:is-open="isLeftSidebarOpen"
        :history="history"
        :workspaces="workspaces"
        :active-workspace-id="activeWorkspaceId"
        :environments="environments"
        :active-env-id="activeEnvId"
        :tabs="tabs"
        @select-history="onSelectHistory"
        @clear-history="clearHistory"
        @select-workspace="activeWorkspaceId = $event"
        @create-workspace="handleCreateWorkspace"
        @delete-workspace="handleDeleteWorkspace"
        @create-folder="handleCreateFolder"
        @delete-folder="handleDeleteFolder"
        @create-request="handleCreateRequest"
        @open-request="onOpenSavedRequest"
        @delete-request="handleDeleteRequest"
        @select-env="activeEnvId = $event"
        @import-workspace="handleImportWorkspace"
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
          @rename="({ id, name }) => renameTab(id, name)"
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
              :env-variables="activeEnvVariables"
            />

            <ResponsePanel
              class="flex-response-panel"
              :response="activeTab.response"
              :error="activeTab.errorMsg"
            />
          </main>

          <ExportSidebar
            :tab="activeTab"
            :is-open="isSidebarOpen"
            :env-variables="activeEnvVariables"
            @close="isSidebarOpen = false"
          />
        </div>
      </div>
    </div>
  </div>
</template>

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
  height: 100%;
  box-sizing: border-box;
  overflow: hidden;
}

.flex-response-panel {
  flex: 1;
  min-height: 0;
  height: 100%;
}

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
