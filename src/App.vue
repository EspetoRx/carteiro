<script setup lang="ts">
import { ref, watch } from "vue";

import AppHeader from "./components/AppHeader.vue";
import TabBar from "./components/TabBar.vue";
import RequestBar from "./components/RequestBar.vue";
import RequestPanel from "./components/RequestPanel.vue";
import ResponsePanel from "./components/ResponsePanel.vue";
import ExportSidebar from "./components/ExportSidebar.vue";
import LeftSidebar from "./components/LeftSidebar.vue";

import { useTabs } from "./composables/useTabs";
import { useHttpSender } from "./composables/useHttpSender";
import {
  useFileOperations,
  hasEnvironmentVariables,
} from "./composables/useFileOperations";
import { useHistory } from "./composables/useHistory";
import { useWorkspaces } from "./composables/useWorkspaces";

import type { HttpMethod } from "./types/http";
import type {
  LeftSidebarTab,
  HistoryItem,
  SavedRequest,
} from "./types/sidebar";

// 1. Gerenciamento de Abas
const {
  tabs,
  activeTabId,
  activeTab,
  addNewTab,
  closeTab,
  getTabLabel,
  renameTab,
  duplicateTab,
} = useTabs();

// 2. Workspaces e Ambientes (Isolados no Composable)
const {
  workspaces,
  activeWorkspaceId,
  environments,
  activeEnvId,
  activeEnvVariables,
  handleCreateWorkspace,
  handleDeleteWorkspace,
  handleCreateFolder,
  handleDeleteFolder,
  handleCreateRequest,
  handleDeleteRequest: deleteRequestFromWorkspace,
  handleImportWorkspace,
} = useWorkspaces(addNewTab, (requestId) => {
  tabs.value = tabs.value.map((tab) =>
    tab.savedRequestId === requestId
      ? { ...tab, savedRequestId: undefined }
      : tab,
  );
});

function handleDeleteRequest(payload: {
  workspaceId: string;
  requestId: string;
}) {
  deleteRequestFromWorkspace(payload);
}

function handleSaveTabToCollection(tabId: string) {
  const tab = tabs.value.find((item) => item.id === tabId);
  if (!tab) return;

  const workspace =
    workspaces.value.find((ws) => ws.id === activeWorkspaceId.value) ||
    workspaces.value[0];
  if (!workspace) return;

  const newSavedRequest: SavedRequest = {
    id: `req-${Date.now()}`,
    folderId: null,
    name: tab.name || "New Request",
    method: tab.method,
    url: tab.url,
    reqBody: tab.reqBody,
    queryParams: JSON.parse(JSON.stringify(tab.queryParams)),
    headerParams: JSON.parse(JSON.stringify(tab.headerParams)),
    auth: JSON.parse(JSON.stringify(tab.auth)),
  };

  workspace.requests.push(newSavedRequest);
  tab.savedRequestId = newSavedRequest.id;
  tab.name = newSavedRequest.name;
}

// 3. Histórico e Envio
const { clearHistory } = useHistory();
const { history, handleSend } = useHttpSender();
const { saveRequestToFile, openRequestFile } = useFileOperations();

// 4. Estados de Interface
const isSidebarOpen = ref(false);
const isLeftSidebarOpen = ref(true);
const leftSidebarTab = ref<LeftSidebarTab>("workspaces");
const isSaveWithVariablesModalOpen = ref(false);
const pendingSaveTab = ref<typeof activeTab.value | null>(null);

// Sincronização em tempo real das alterações da aba ativa na requisição salva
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

function onSelectHistory(item: HistoryItem) {
  const existingTab = tabs.value.find((tab) => {
    if (tab.name !== (item.title || "Untitled tab")) return false;
    if (tab.method !== item.method) return false;
    if (tab.url !== item.url) return false;
    if (tab.reqBody !== (item.reqBody || "")) return false;

    const sameQueryParams =
      JSON.stringify(tab.queryParams || []) ===
      JSON.stringify(item.queryParams || []);
    if (!sameQueryParams) return false;

    const sameHeaderParams =
      JSON.stringify(tab.headerParams || []) ===
      JSON.stringify(item.headerParams || []);
    if (!sameHeaderParams) return false;

    return (
      JSON.stringify(tab.auth || { type: "none" }) ===
      JSON.stringify(item.auth || { type: "none" })
    );
  });

  if (existingTab) {
    activeTabId.value = existingTab.id;
    return;
  }

  addNewTab({
    name: item.title || "Untitled tab",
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

function handleSaveRequest() {
  if (!activeTab.value) return;

  if (!hasEnvironmentVariables(activeTab.value)) {
    saveRequestToFile(activeTab.value, "preserve");
    return;
  }

  pendingSaveTab.value = activeTab.value;
  isSaveWithVariablesModalOpen.value = true;
}

function confirmSaveRequest(mode: "preserve" | "values") {
  if (!pendingSaveTab.value) return;
  saveRequestToFile(pendingSaveTab.value, mode);
  pendingSaveTab.value = null;
  isSaveWithVariablesModalOpen.value = false;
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
      @save="handleSaveRequest()"
    />

    <div
      v-if="isSaveWithVariablesModalOpen"
      class="save-choice-overlay"
      @click="isSaveWithVariablesModalOpen = false"
    >
      <div class="save-choice-modal" @click.stop>
        <div class="save-choice-header">
          <h3>Environment variables detected</h3>
          <p>
            This request contains environment variables. Choose how to export
            it.
          </p>
        </div>

        <div class="save-choice-actions">
          <button
            class="save-choice-primary"
            @click="confirmSaveRequest('preserve')"
          >
            Export with Variables
          </button>
          <button
            class="save-choice-secondary"
            @click="confirmSaveRequest('values')"
          >
            Export with Variables Values
          </button>
        </div>
      </div>
    </div>

    <div class="main-body-container">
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
          @save-tab="
            (id) => {
              const tab = tabs.find((item) => item.id === id);
              if (tab) saveRequestToFile(tab);
            }
          "
          @save-to-collection="handleSaveTabToCollection"
          @duplicate-tab="duplicateTab"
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
@import "./styles/app.css";

.save-choice-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.66);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
}

.save-choice-modal {
  width: min(480px, calc(100vw - 32px));
  background: #1f1f1f;
  border: 1px solid #3c3c3c;
  border-radius: 12px;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.35);
  padding: 22px 20px 18px;
}

.save-choice-header h3 {
  margin: 0 0 8px;
  font-size: 20px;
  color: #ffffff;
}

.save-choice-header p {
  margin: 0;
  color: #d1d1d1;
  line-height: 1.5;
  font-size: 14px;
}

.save-choice-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 18px;
}

.save-choice-primary,
.save-choice-secondary {
  border: none;
  border-radius: 8px;
  padding: 12px 14px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition:
    transform 0.15s ease,
    filter 0.15s ease;
}

.save-choice-primary {
  background: #0e639c;
  color: #ffffff;
}

.save-choice-secondary {
  background: #2d2d2d;
  color: #ffffff;
  border: 1px solid #4a4a4a;
}

.save-choice-primary:hover,
.save-choice-secondary:hover {
  transform: translateY(-1px);
  filter: brightness(1.04);
}
</style>
