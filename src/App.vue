<!-- src/App.vue -->
<script setup lang="ts">
import AppHeader from "./components/AppHeader.vue";
import TabBar from "./components/TabBar.vue";
import RequestBar from "./components/RequestBar.vue";
import RequestPanel from "./components/RequestPanel.vue";
import ResponsePanel from "./components/ResponsePanel.vue";
import ExportSidebar from "./components/ExportSidebar.vue";
import LeftSidebar from "./components/LeftSidebar.vue";
import FlowsPanel from "./components/sidebar/FlowsPanel.vue";
import WorkspaceCreateModal from "./components/modals/WorkspaceCreateModal.vue";
import WorkspaceAlertModal from "./components/modals/AlertModal.vue";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";

import { useAppState } from "./composables/useAppState";
import { useEnvironments } from "./composables/useEnvironments";
import { useWorkspaceActions } from "./composables/useWorkspaceActions";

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
const { activeEnvironment } = useEnvironments();
const { promptDeleteWorkspace } = useWorkspaceActions(
  undefined,
  () => activeWorkspaceId.value,
);

let unlistenNativeMenu: UnlistenFn | undefined;
const themeMode = ref<"dark" | "light" | "system">("system");
const memoryUsage = ref<number | null>(null);
const cpuUsage = ref<number | null>(null);
const storageUsage = ref<number | null>(null);
const isAboutOpen = ref(false);
const isCreateWorkspaceModalOpen = ref(false);
let memoryTimer: number | undefined;
let systemThemeMedia: MediaQueryList | undefined;
const isFooterWorkspaceMenuOpen = ref(false);

const isAlertModalOpen = ref(false);
const alertMessage = ref("");

const requestStatus = computed(() => {
  if (activeRun.value) {
    if (activeRun.value.status === "running") {
      return { label: "Running flow...", state: "loading" };
    }
    if (activeRun.value.status === "paused") {
      return { label: "Flow paused", state: "loading" };
    }
    if (activeRun.value.status === "completed") {
      return { label: "Run completed", state: "success" };
    }
    if (activeRun.value.status === "stopped") {
      return { label: "Run stopped", state: "error" };
    }
  }

  if (
    activeTab.value?.loading ||
    activeTab.value?.progressState === "loading"
  ) {
    return { label: "Sending request...", state: "loading" };
  }
  if (activeTab.value?.progressState === "error" || activeTab.value?.errorMsg) {
    return { label: "Request failed", state: "error" };
  }
  if (
    activeTab.value?.progressState === "success" ||
    activeTab.value?.response
  ) {
    return { label: "Request completed", state: "success" };
  }
  return { label: "Ready", state: "ready" };
});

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

function openAbout() {
  isAboutOpen.value = true;
}

function getLocalStorageUsage(): number {
  let total = 0;
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index) || "";
    total += new Blob([key, localStorage.getItem(key) || ""]).size;
  }
  return total;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

async function updateResourceUsage() {
  const [memoryResult, cpuResult, storageResult] = await Promise.allSettled([
    invoke<number>("get_memory_usage"),
    invoke<number>("get_cpu_usage"),
    navigator.storage?.estimate?.(),
  ]);

  memoryUsage.value =
    memoryResult.status === "fulfilled" ? memoryResult.value : null;
  cpuUsage.value = cpuResult.status === "fulfilled" ? cpuResult.value : null;
  storageUsage.value =
    storageResult.status === "fulfilled" &&
    storageResult.value?.usage !== undefined
      ? storageResult.value.usage
      : getLocalStorageUsage();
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
    const content = await readTextFile(filePathStr);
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

    const finalName = parsed.name;
    const newId = `ws-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    parsed.id = newId;
    parsed.name = finalName;

    handleImportWorkspace(parsed);
    activeWorkspaceId.value = newId;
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
      await writeTextFile(filePath, fileContent);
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
  await updateResourceUsage();
  memoryTimer = window.setInterval(updateResourceUsage, 5000);
  document.addEventListener("click", handleDocumentClick);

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
  if (memoryTimer) window.clearInterval(memoryTimer);
  document.removeEventListener("click", handleDocumentClick);
});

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

watch(
  () => workspaces.value.length,
  async (newLength) => {
    try {
      setTimeout(async () => {
        await invoke("update_delete_workspace_menu", {
          enabled: newLength > 1,
        });
      }, 100);
    } catch (error) {
      console.error(
        "Erro ao atualizar estado do menu nativo de workspace:",
        error,
      );
    }
  },
  { immediate: true },
);

function handleDocumentClick(event: MouseEvent) {
  const target = event.target as HTMLElement;
  if (
    !target.closest(".app-menu") &&
    !target.closest(".footer-workspace-selector")
  ) {
    isFooterWorkspaceMenuOpen.value = false;
  }
}

function toggleFooterMenu(event: MouseEvent) {
  event.stopPropagation();
  isFooterWorkspaceMenuOpen.value = !isFooterWorkspaceMenuOpen.value;
  console.log(
    "🔍 [DEBUG] O menu do rodapé está aberto?",
    isFooterWorkspaceMenuOpen.value,
  );
  console.log("📂 [DEBUG] Workspaces atuais:", workspaces.value);
}
</script>

<template>
  <div class="app-layout">
    <AppHeader
      :tab-count="tabs.length"
      :can-save-to-collection="Boolean(activeTab && !activeTab.savedRequestId)"
      :theme-mode="themeMode"
      :workspaces="workspaces"
      :active-workspace-id="activeWorkspaceId"
      @new-tab="addNewTab()"
      @close-tab="closeTab(activeTabId)"
      @close-all-tabs="closeAllTabs"
      @open="openRequestFile(openRequestFromFile, true)"
      @save="handleSaveRequest()"
      @save-multiple="saveMultipleRequestsToFile(tabs)"
      @save-to-collection="handleSaveTabToCollection(activeTabId)"
      @about="openAbout"
      @set-theme="setTheme"
      @create-workspace="
        () => {
          isCreateWorkspaceModalOpen = true;
        }
      "
      @select-workspace="activeWorkspaceId = $event"
      @import-workspace="triggerImportFromHeader"
      @export-workspace="triggerExportWorkspaceFromHeader"
    />

    <div
      v-if="isAboutOpen"
      class="about-overlay"
      @click.self="isAboutOpen = false"
    >
      <section class="about-dialog" role="dialog" aria-modal="true">
        <button
          class="about-close"
          type="button"
          aria-label="Close About Carteiro"
          title="Close"
          @click="isAboutOpen = false"
        >
          x
        </button>
        <img class="about-logo" src="./assets/carteiro.png" alt="Carteiro" />
        <h1>Carteiro</h1>
        <span class="about-version">Version 0.4.0</span>
        <p>
          A desktop HTTP client for sending requests, managing environments, and
          automating API checks with scripts.
        </p>
        <button class="about-action" type="button" @click="isAboutOpen = false">
          Close
        </button>
      </section>
    </div>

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
            Export keeping variables
          </button>
          <button
            class="save-choice-secondary"
            @click="confirmSaveRequest('values')"
          >
            Export with resolved values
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
        :initial-flow-id="activeTab?.flowId"
        :initial-request-id="activeTab?.savedRequestId"
        @select-history="onSelectHistory"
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
        @import-workspace="handleImportWorkspace"
        @export-workspace="triggerExportWorkspaceFromHeader"
        @close-tab="closeTab"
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
                :env-variables="activeEnvVariables"
                :test-result="activeTab.testResult"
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

    <footer
      class="app-status-bar"
      aria-label="Application status"
      style="overflow: visible !important; position: relative; z-index: 50"
    >
      <span class="status-item" :class="`status-item--${requestStatus.state}`">
        <span class="status-indicator" aria-hidden="true"></span>
        {{ requestStatus.label }}
      </span>

      <!-- Workspace Interativo no Rodapé com Dropup corrigido -->
      <span
        class="status-item footer-workspace-selector"
        style="
          position: relative;
          display: inline-flex;
          align-items: center;
          overflow: visible;
        "
      >
        Workspace:
        <button
          type="button"
          class="footer-workspace-btn"
          @click="toggleFooterMenu"
          style="
            background: transparent;
            border: none;
            color: inherit;
            cursor: pointer;
            font-weight: bold;
            display: inline-flex;
            align-items: center;
            gap: 4px;
            padding: 2px 6px;
            border-radius: 4px;
          "
        >
          <span>{{
            workspaces.find((w: any) => w.id === activeWorkspaceId)?.name ||
            "Default"
          }}</span>
          <span style="font-size: 10px">▾</span>
        </button>

        <!-- Menu Dropdown/Dropup Forçado -->
        <div
          v-if="isFooterWorkspaceMenuOpen"
          style="
            position: absolute;
            bottom: calc(100% + 8px);
            left: 0;
            min-width: 180px;
            z-index: 999999;
            background: #252525;
            border: 1px solid #3a3a3a;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5);
            border-radius: 6px;
            padding: 4px 0;
            display: block !important;
          "
        >
          <button
            v-for="ws in workspaces"
            :key="ws.id"
            type="button"
            @click="
              activeWorkspaceId = ws.id;
              isFooterWorkspaceMenuOpen = false;
              console.log('✅ Workspace alterado para:', ws.name);
            "
            :style="{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              width: '100%',
              padding: '8px 12px',
              background:
                ws.id === activeWorkspaceId
                  ? 'rgba(255, 255, 255, 0.1)'
                  : 'transparent',
              border: 'none',
              color: '#ffffff',
              textAlign: 'left',
              cursor: 'pointer',
              fontSize: '13px',
            }"
          >
            <span>{{ ws.id === activeWorkspaceId ? "✓" : "📂" }}</span>
            <span>{{ ws.name }}</span>
          </button>
        </div>
      </span>

      <span class="status-item">
        Environment:
        <strong>{{ activeEnvironment?.name || "Default" }}</strong>
      </span>
      <span class="status-item status-item--right">
        {{ tabs.length }} {{ tabs.length === 1 ? "Tab" : "Tabs" }}
      </span>
      <span v-if="memoryUsage !== null" class="status-item">
        RAM: {{ (memoryUsage / 1024 / 1024).toFixed(1) }} MB
      </span>
      <span v-if="cpuUsage !== null" class="status-item">
        CPU: {{ cpuUsage.toFixed(1) }}%
      </span>
      <span v-if="storageUsage !== null" class="status-item">
        Storage / Cache: {{ formatBytes(storageUsage) }}
      </span>
    </footer>
  </div>
  <WorkspaceCreateModal
    :is-open="isCreateWorkspaceModalOpen"
    :workspaces="workspaces"
    @close="isCreateWorkspaceModalOpen = false"
    @confirm="
      ((name: string) => {
        handleCreateWorkspace(name);
        isCreateWorkspaceModalOpen = false;
      }) as any
    "
  />
  <WorkspaceAlertModal
    :is-open="isAlertModalOpen"
    title="Cannot Delete Workspace"
    :message="alertMessage"
    @close="isAlertModalOpen = false"
  />
</template>

<style>
@import "./styles/app-shell.css";
</style>
