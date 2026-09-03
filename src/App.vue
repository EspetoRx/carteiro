<script setup lang="ts">
import AppHeader from "./components/AppHeader.vue";
import TabBar from "./components/TabBar.vue";
import RequestBar from "./components/RequestBar.vue";
import RequestPanel from "./components/RequestPanel.vue";
import ResponsePanel from "./components/ResponsePanel.vue";
import ExportSidebar from "./components/ExportSidebar.vue";
import LeftSidebar from "./components/LeftSidebar.vue";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { onMounted, onUnmounted, ref } from "vue";

import { useAppState } from "./composables/useAppState";

const {
  tabs,
  activeTabId,
  activeTab,
  addNewTab,
  closeTab,
  getTabLabel,
  renameTab,
  duplicateTab,
  closeTabsExcept,
  closeTabsToLeft,
  closeTabsToRight,
  moveTab,
  reorderTabs,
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
  handleImportWorkspace,
  handleDeleteRequest,
  handleSaveTabToCollection,
  clearHistory,
  history,
  handleSend,
  saveRequestToFile,
  saveMultipleRequestsToFile,
  openRequestFile,
  isSidebarOpen,
  isLeftSidebarOpen,
  leftSidebarTab,
  isSaveWithVariablesModalOpen,
  onSelectHistory,
  onOpenSavedRequest,
  openRequestFromFile,
  closeAllTabs,
  handleSaveRequest,
  confirmSaveRequest,
} = useAppState();

let unlistenNativeMenu: UnlistenFn | undefined;
const themeMode = ref<"dark" | "light" | "system">("system");
let systemThemeMedia: MediaQueryList | undefined;

function applyTheme() {
  const prefersLight = systemThemeMedia?.matches ?? false;
  const theme =
    themeMode.value === "system"
      ? prefersLight
        ? "light"
        : "dark"
      : themeMode.value;
  document.documentElement.dataset.theme = theme;
}

function setTheme(mode: "dark" | "light" | "system") {
  themeMode.value = mode;
  localStorage.setItem("carteiro-theme", mode);
  applyTheme();
}

function handleSystemThemeChange() {
  if (themeMode.value === "system") applyTheme();
}

onMounted(async () => {
  const storedTheme = localStorage.getItem("carteiro-theme");
  if (
    storedTheme === "dark" ||
    storedTheme === "light" ||
    storedTheme === "system"
  ) {
    themeMode.value = storedTheme;
  }
  systemThemeMedia = window.matchMedia("(prefers-color-scheme: light)");
  systemThemeMedia.addEventListener("change", handleSystemThemeChange);
  applyTheme();

  try {
    unlistenNativeMenu = await listen<string>("native-menu", (event) => {
      switch (event.payload) {
        case "native-menu:new-request":
          addNewTab();
          break;
        case "native-menu:close-request":
          closeTab(activeTabId.value);
          break;
        case "native-menu:close-all-requests":
          closeAllTabs();
          break;
        case "native-menu:open-request":
          openRequestFile(openRequestFromFile, true);
          break;
        case "native-menu:save-request":
          handleSaveRequest();
          break;
        case "native-menu:save-multiple-requests":
          saveMultipleRequestsToFile(tabs.value);
          break;
        case "native-menu:save-to-collection":
          handleSaveTabToCollection(activeTabId.value);
          break;
        case "native-menu:theme-dark":
          setTheme("dark");
          break;
        case "native-menu:theme-light":
          setTheme("light");
          break;
        case "native-menu:theme-system":
          setTheme("system");
          break;
      }
    });
  } catch {
    // The web preview does not expose Tauri's native event bridge.
  }
});

onUnmounted(() => {
  unlistenNativeMenu?.();
  systemThemeMedia?.removeEventListener("change", handleSystemThemeChange);
});
</script>

<template>
  <div class="app-layout">
    <AppHeader
      :tab-count="tabs.length"
      :can-save-to-collection="Boolean(activeTab && !activeTab.savedRequestId)"
      :theme-mode="themeMode"
      @new-tab="addNewTab()"
      @close-tab="closeTab(activeTabId)"
      @close-all-tabs="closeAllTabs"
      @open="openRequestFile(openRequestFromFile, true)"
      @save="handleSaveRequest()"
      @save-multiple="saveMultipleRequestsToFile(tabs)"
      @save-to-collection="handleSaveTabToCollection(activeTabId)"
      @set-theme="setTheme"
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
          @close-other-tabs="closeTabsExcept"
          @close-tabs-left="closeTabsToLeft"
          @close-tabs-right="closeTabsToRight"
          @move-tab="moveTab"
          @reorder-tabs="reorderTabs"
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
              :variables="activeEnvVariables"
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
@import "./styles/app-shell.css";
</style>
