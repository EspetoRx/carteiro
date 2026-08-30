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
import { useFileOperations } from "./composables/useFileOperations";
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
  handleDeleteRequest,
  handleImportWorkspace,
} = useWorkspaces(addNewTab);

// 3. Histórico e Envio
const { clearHistory } = useHistory();
const { history, handleSend } = useHttpSender();
const { saveRequestToFile, openRequestFile } = useFileOperations();

// 4. Estados de Interface
const isSidebarOpen = ref(false);
const isLeftSidebarOpen = ref(true);
const leftSidebarTab = ref<LeftSidebarTab>("workspaces");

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
</style>
