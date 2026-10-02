<!-- src/App.vue -->
<script setup lang="ts">
import AppHeader from "./components/layout/AppHeader.vue";
import TabBar from "./components/layout/TabBar.vue";
import RequestBar from "./components/requests/RequestBar.vue";
import RequestPanel from "./components/requests/RequestPanel.vue";
import ResponsePanel from "./components/requests/ResponsePanel.vue";
import ExportSidebar from "./components/layout/ExportSidebar.vue";
import LeftSidebar from "./components/layout/LeftSidebar.vue";
import FlowsPanel from "./components/left-sidebar/FlowsPanel.vue";
import AppStatusBar from "./components/layout/AppStatusBar.vue";
import EmptyStateView from "./components/common/EmptyStateView.vue";

// Importações dos modais que estavam faltando na raiz do DOM
import WorkspaceCreateModal from "./components/modals/WorkspaceCreateModal.vue";
import WorkspaceDeleteModal from "./components/modals/WorkspaceDeleteModal.vue";
import EnvironmentModals from "./components/modals/EnvironmentModals.vue";
import AboutModal from "./components/modals/AboutModal.vue";
import CookieManagerModal from "./components/modals/CookieManagerModal.vue";
import DocumentationView from "./components/layout/DocumentationView.vue";

import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { useI18n, type Locale } from "./i18n";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";

import { useAppState } from "./composables/useAppState";
import { useEnvironments } from "./composables/useEnvironments";
import { useEnvironmentActions } from "./composables/useEnvironmentActions";
import { useFlowActions } from "./composables/useFlowActions";
import FlowDeleteModal from "./components/modals/FlowDeleteModal.vue";
import { useWorkspaceActions } from "./composables/useWorkspaceActions";
import { useSystemMetrics } from "./composables/useSystemMetrics";
import { useAppTheme } from "./composables/useAppTheme";
import AlertModal from "./components/modals/AlertModal.vue";
import {
  askFileAutoSave,
  performFileOperation,
} from "./composables/useFileSessions";
import { registerWorkspaceFileSession } from "./composables/useWorkspaceFileSession";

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
  openFlow,
  handleSaveTabToCollection,
  clearHistory,
  removeHistoryItem,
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
  activeRun,
} = useAppState();

const {
  activeEnvironment,
  environments: globalEnvironments,
  activeEnvId: globalActiveEnvId,
} = useEnvironments();
const {
  openModal,
  openDeleteActive,
  openDeleteById,
  exportActiveEnvironment,
  exportEnvironmentById,
  cycleEnvironment,
  importEnvironmentFromFile,
} = useEnvironmentActions();

const {
  flows,
  flowToDelete,
  createFlow,
  importFlow,
  exportFlowById,
  promptDeleteFlow,
  cancelDeleteFlow,
  confirmDeleteFlow,
} = useFlowActions({ workspaces, activeWorkspaceId, tabs, openFlow, closeTab });
// Conectando com as ações e estados compartilhados do workspace
const {
  isCreateWorkspaceModalOpen,
  workspaceToDelete,
  promptDeleteWorkspace,
  cancelDeleteWorkspace,
} = useWorkspaceActions();

const { themeMode, setTheme } = useAppTheme();
const { t, locale, setLocale, nativeMenuLabels } = useI18n();
const { memoryUsage, cpuUsage, storageUsage, formatBytes } = useSystemMetrics();

let unlistenNativeMenu: UnlistenFn | undefined;
const isAboutOpen = ref(false);
const isCookieManagerOpen = ref(false);
const isDocumentationOpen = ref(false);
const isAlertModalOpen = ref(false);
const alertMessage = ref("");
const alertTitle = ref("");

const requestStatus = computed(() => {
  if (activeRun.value) {
    if (activeRun.value.status === "running") {
      return { label: t("status.flowRunning"), state: "loading" };
    }
    if (activeRun.value.status === "paused") {
      return { label: t("status.flowPaused"), state: "loading" };
    }
    if (activeRun.value.status === "completed") {
      return { label: t("status.runCompleted"), state: "success" };
    }
    if (activeRun.value.status === "stopped") {
      return { label: t("status.runStopped"), state: "error" };
    }
  }

  if (
    activeTab.value?.loading ||
    activeTab.value?.progressState === "loading"
  ) {
    return { label: t("status.sending"), state: "loading" };
  }
  if (activeTab.value?.progressState === "error" || activeTab.value?.errorMsg) {
    return { label: t("status.failed"), state: "error" };
  }
  if (
    activeTab.value?.progressState === "success" ||
    activeTab.value?.response
  ) {
    return { label: t("status.completed"), state: "success" };
  }
  return { label: t("status.ready"), state: "ready" };
});

function executeDeleteWorkspace() {
  if (workspaceToDelete.value) {
    handleDeleteWorkspace(workspaceToDelete.value.id);
    cancelDeleteWorkspace();
  }
}

function executeCreateWorkspace(name: string) {
  handleCreateWorkspace(name);
  isCreateWorkspaceModalOpen.value = false; // Fecha o modal após criar
}

function openAbout() {
  isAboutOpen.value = true;
}

async function triggerImportFromHeader() {
  try {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const { readTextFile } = await import("@tauri-apps/plugin-fs");

    const selectedPath = await open({
      multiple: false,
      filters: [{ name: "Carteiro Workspace", extensions: ["cwsk"] }],
    });

    if (!selectedPath) return;

    const filePathStr = selectedPath as string;
    const content = await performFileOperation(filePathStr, "reading", () =>
      readTextFile(filePathStr),
    );
    const parsed = JSON.parse(content);

    if (
      !parsed.name ||
      !Array.isArray(parsed.folders) ||
      !Array.isArray(parsed.requests)
    ) {
      alert("O arquivo selecionado não é um arquivo .cwsk válido.");
      return;
    }

    if (!Array.isArray(parsed.environments)) {
      parsed.environments = [];
    }
    if (parsed.activeEnvId === undefined) {
      parsed.activeEnvId = null;
    }

    const autoSave = askFileAutoSave(filePathStr);

    const finalName = parsed.name;
    const newId = `ws-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    parsed.id = newId;
    parsed.name = finalName;

    handleImportWorkspace(parsed);
    activeWorkspaceId.value = newId;
    const importedWorkspace = workspaces.value.find(
      (item) => item.id === newId,
    );
    if (importedWorkspace) {
      registerWorkspaceFileSession(importedWorkspace, filePathStr, autoSave);
    }
  } catch (err: any) {
    if (err?.name !== "AbortError") {
      alert(
        `Erro ao ler o arquivo .cwsk do workspace: ${err?.message || String(err)}`,
      );
      console.error(err);
    }
  }
}

async function triggerExportWorkspaceFromHeader() {
  const ws = workspaces.value.find(
    (w: any) => w.id === activeWorkspaceId.value,
  );
  if (!ws) {
    alert("Nenhum workspace ativo encontrado para exportar.");
    return;
  }

  const exportData: any = JSON.parse(JSON.stringify(ws));
  exportData.environments = JSON.parse(
    JSON.stringify(environments.value || []),
  );
  exportData.activeEnvId = activeEnvId.value || null;

  const fileContent = JSON.stringify(exportData, null, 2);
  const safeName = ws.name.toLowerCase().replace(/[^a-z0-9]/g, "_");
  const defaultFileName = `${safeName}.cwsk`;

  try {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const { writeTextFile } = await import("@tauri-apps/plugin-fs");

    const filePath = await save({
      defaultPath: defaultFileName,
      filters: [{ name: "Carteiro Workspace", extensions: ["cwsk"] }],
    });

    if (filePath) {
      await performFileOperation(filePath, "writing", () =>
        writeTextFile(filePath, fileContent),
      );
    }
  } catch (err: any) {
    if (err?.name !== "AbortError") {
      console.error("Erro ao exportar workspace:", err);
      alert(
        `Não foi possível salvar o arquivo: ${err?.message || String(err)}`,
      );
    }
  }
}

function handleWorkspaceImport(
  workspace: any,
  sourceFile?: { path: string; autoSave: boolean },
) {
  handleImportWorkspace(workspace);
  if (sourceFile) {
    const importedWorkspace = workspaces.value.find(
      (item) => item.id === workspace.id,
    );
    if (importedWorkspace) {
      registerWorkspaceFileSession(
        importedWorkspace,
        sourceFile.path,
        sourceFile.autoSave,
      );
    }
  }
}

onMounted(async () => {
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
        case "native-menu:new-workspace":
          isCreateWorkspaceModalOpen.value = true;
          break;
        case "native-menu:import-workspace":
          triggerImportFromHeader();
          break;
        case "native-menu:export-workspace":
          triggerExportWorkspaceFromHeader();
          break;
        case "native-menu:delete-workspace":
          if (workspaces.value.length <= 1) {
            alertTitle.value = "Cannot Delete Workspace";
            alertMessage.value =
              "You must have at least one workspace. The last workspace cannot be deleted.";
            isAlertModalOpen.value = true;
            return;
          }
          const activeWs = workspaces.value.find(
            (w) => w.id === activeWorkspaceId.value,
          );
          if (activeWs) {
            promptDeleteWorkspace(activeWs);
          }
          break;
        case "native-menu:about-carteiro":
          openAbout();
          break;
        case "native-menu:cookie-manager":
          isCookieManagerOpen.value = true;
          break;
        case "native-menu:open-documentation":
          isDocumentationOpen.value = true;
          break;
        case "native-menu:new-environment":
          openModal("create");
          break;
        case "native-menu:add-variable":
          openModal("add-variable");
          break;
        case "native-menu:import-environment":
          importEnvironmentFromFile();
          break;
        case "native-menu:export-active-environment":
          exportActiveEnvironment();
          break;
        case "native-menu:next-environment":
          cycleEnvironment(1);
          break;
        case "native-menu:previous-environment":
          cycleEnvironment(-1);
          break;
        case "native-menu:delete-active-environment":
          openDeleteActive();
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
        case "native-menu:new-flow":
          createFlow();
          break;
        case "native-menu:import-flow":
          importFlow();
          break;
        case "native-menu:clear-history":
          clearHistory();
          break;
        default: {
          const language = event.payload.match(/^native-menu:language-(.+)$/);
          if (language) {
            setLocale(language[1] as Locale);
            break;
          }
          const [, action, id] =
            event.payload.match(/^native-menu:([a-z-]+):(.+)$/) || [];
          if (!id) break;
          if (action === "export-environment") exportEnvironmentById(id);
          else if (action === "delete-environment") openDeleteById(id);
          else if (action === "export-flow") exportFlowById(id);
          else if (action === "delete-flow") promptDeleteFlow(id);
          else if (action === "delete-history") removeHistoryItem(id);
          break;
        }
      }
    });
  } catch {
    // Web preview fallback
  }
});

onUnmounted(() => {
  unlistenNativeMenu?.();
});

watch(
  locale,
  async () => {
    try {
      await invoke("set_native_menu_labels", { labels: nativeMenuLabels() });
    } catch {
      // Web preview fallback
    }
  },
  { immediate: true },
);

watch(
  () => [
    flows.value.map((flow) => ({ id: flow.id, name: flow.name })),
    history.value.slice(0, 20).map((item) => item.id),
  ],
  async () => {
    try {
      await invoke("update_flow_menus", {
        flows: flows.value.map((flow) => ({ id: flow.id, name: flow.name })),
      });
      await invoke("update_history_menu", {
        items: history.value.slice(0, 20).map((item) => ({
          id: item.id,
          name: `${item.method} ${item.title || item.url || "Untitled request"}`,
        })),
        total: history.value.length,
      });
    } catch {
      // Web preview fallback
    }
  },
  { immediate: true, deep: true },
);

watch(
  () => [
    globalEnvironments.value.map((env) => ({ id: env.id, name: env.name })),
    globalActiveEnvId.value,
  ],
  async () => {
    try {
      await invoke("update_environment_menus", {
        environments: globalEnvironments.value.map((env) => ({
          id: env.id,
          name: env.name,
        })),
        hasActive: Boolean(activeEnvironment.value),
      });
    } catch {
      // Web preview fallback
    }
  },
  { immediate: true, deep: true },
);

watch(
  activeTab,
  (newTab) => {
    if (!newTab) return;

    if (newTab.flowId) {
      leftSidebarTab.value = "flows";
      return;
    }

    if (newTab.savedRequestId && newTab.workspaceId) {
      leftSidebarTab.value = "workspaces";
      if (newTab.workspaceId !== activeWorkspaceId.value) {
        activeWorkspaceId.value = newTab.workspaceId;
      }
    }
  },
  { immediate: true },
);
</script>

<template>
  <div class="app-layout">
    <AppHeader
      :tab-count="tabs.length"
      :can-save-to-collection="Boolean(activeTab && !activeTab.savedRequestId)"
      :theme-mode="themeMode"
      :workspaces="workspaces"
      :active-workspace-id="activeWorkspaceId"
      :environments="globalEnvironments"
      :active-env-id="globalActiveEnvId"
      @select-env="globalActiveEnvId = $event"
      @create-env="openModal('create')"
      @add-variable="openModal('add-variable')"
      @import-env="importEnvironmentFromFile"
      @export-active-env="exportActiveEnvironment"
      @export-env="exportEnvironmentById"
      @delete-active-env="openDeleteActive"
      @delete-env="openDeleteById"
      @next-env="cycleEnvironment(1)"
      @previous-env="cycleEnvironment(-1)"
      :flows="flows"
      :history="history"
      @create-flow="createFlow"
      @import-flow="importFlow"
      @export-flow="exportFlowById"
      @delete-flow="promptDeleteFlow"
      @select-history="onSelectHistory"
      @delete-history="removeHistoryItem"
      @clear-history="clearHistory"
      @new-tab="addNewTab()"
      @close-tab="closeTab(activeTabId)"
      @close-all-tabs="closeAllTabs"
      @open="openRequestFile(openRequestFromFile, true)"
      @save="handleSaveRequest()"
      @save-multiple="saveMultipleRequestsToFile(tabs)"
      @save-to-collection="handleSaveTabToCollection(activeTabId)"
      :current-url="activeTab?.url || ''"
      @cookie-manager="isCookieManagerOpen = true"
      @documentation="isDocumentationOpen = true"
      @about="openAbout"
      @set-theme="setTheme"
      @create-workspace="isCreateWorkspaceModalOpen = true"
      @select-workspace="activeWorkspaceId = $event"
      @import-workspace="triggerImportFromHeader"
      @export-workspace="triggerExportWorkspaceFromHeader"
      @delete-workspace="
        () => {
          const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);
          if (activeWs) promptDeleteWorkspace(activeWs);
        }
      "
    />

    <DocumentationView
      v-if="isDocumentationOpen"
      @close="isDocumentationOpen = false"
    />

    <div v-else class="main-body-container">
      <!-- No template do src/App.vue -->
      <LeftSidebar
        v-model:active-tab="leftSidebarTab"
        v-model:is-open="isLeftSidebarOpen"
        :history="history"
        :workspaces="workspaces"
        :active-workspace-id="activeWorkspaceId"
        :environments="environments"
        :active-env-id="activeEnvId"
        :tabs="tabs"
        :initial-flow-id="activeTab?.flowId"
        :initial-request-id="activeTab?.savedRequestId"
        @select-history="onSelectHistory"
        @delete-history="removeHistoryItem"
        @clear-history="clearHistory"
        @select-workspace="activeWorkspaceId = $event"
        @create-workspace="isCreateWorkspaceModalOpen = true"
        @delete-workspace="handleDeleteWorkspace"
        @create-folder="handleCreateFolder"
        @delete-folder="handleDeleteFolder"
        @create-request="handleCreateRequest"
        @open-request="onOpenSavedRequest"
        @delete-request="handleDeleteRequest"
        @select-env="activeEnvId = $event"
        @open-flow="openFlow"
        @import-workspace="handleWorkspaceImport"
        @export-workspace="triggerExportWorkspaceFromHeader"
        @close-tab="closeTab"
      />

      <div class="content-container">
        <TabBar
          v-if="tabs.length > 0"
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

        <EmptyStateView
          v-if="tabs.length === 0 || !activeTab"
          @new-request="addNewTab()"
          @open-request="openRequestFile(openRequestFromFile, true)"
        />

        <div v-else class="workspace-wrapper">
          <main class="main-content">
            <FlowsPanel
              v-if="activeTab.flowId"
              class="flow-workspace"
              :workspaces="workspaces"
              :active-workspace-id="activeWorkspaceId"
              :initial-flow-id="activeTab.flowId"
            />

            <template v-else>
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
                v-model:preRequestScript="activeTab.preRequestScript"
                v-model:testScript="activeTab.testScript"
                :method="activeTab.method"
                :url="activeTab.url"
                :env-variables="activeEnvVariables"
                :test-result="activeTab.testResult"
                @cookie-manager="isCookieManagerOpen = true"
              />

              <ResponsePanel
                class="flex-response-panel"
                :response="activeTab.response"
                :error="activeTab.errorMsg"
                :test-result="activeTab.testResult"
              />
            </template>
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

    <AppStatusBar
      :theme-mode="themeMode"
      @set-theme="setTheme"
      :request-status="requestStatus"
      :workspaces="workspaces"
      :active-workspace-id="activeWorkspaceId"
      :active-environment-name="activeEnvironment?.name || t('status.default')"
      :environments="globalEnvironments"
      :active-env-id="globalActiveEnvId"
      @select-env="globalActiveEnvId = $event"
      :tab-count="tabs.length"
      :memory-usage="memoryUsage"
      :cpu-usage="cpuUsage"
      :storage-usage="storageUsage"
      :format-bytes="formatBytes"
      @select-workspace="activeWorkspaceId = $event"
    />

    <!-- Insira este bloco logo antes do último </div> do template principal -->
    <EnvironmentModals />

    <AboutModal :is-open="isAboutOpen" @close="isAboutOpen = false" />
    <CookieManagerModal
      :is-open="isCookieManagerOpen"
      :current-url="activeTab?.url || ''"
      @close="isCookieManagerOpen = false"
    />

    <FlowDeleteModal
      :flow-name="flowToDelete?.name ?? null"
      @close="cancelDeleteFlow"
      @confirm="confirmDeleteFlow"
    />

    <WorkspaceCreateModal
      :is-open="isCreateWorkspaceModalOpen"
      :workspaces="workspaces"
      @close="isCreateWorkspaceModalOpen = false"
      @confirm="executeCreateWorkspace"
    />

    <WorkspaceDeleteModal
      :is-open="workspaceToDelete !== null"
      :workspace="workspaceToDelete"
      @close="cancelDeleteWorkspace"
      @confirm="executeDeleteWorkspace"
    />

    <AlertModal
      :is-open="isAlertModalOpen"
      :title="alertTitle"
      :message="alertMessage"
      @close="isAlertModalOpen = false"
    />
  </div>
</template>

<style>
@import "./styles/app-shell.css";
</style>
