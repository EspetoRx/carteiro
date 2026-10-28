<!-- src/App.vue -->
<script setup lang="ts">
import WindowResizeHandles from "./components/app/WindowResizeHandles.vue";
import EmptyStateView from "./components/app/EmptyStateView.vue";
import AppLoadingScreen from "./components/app/AppLoadingScreen.vue";
import ModalHost from "./components/app/ModalHost.vue";
import AppTabWorkspace from "./components/app/AppTabWorkspace.vue";
import AppNavigation from "./components/app/AppNavigation.vue";
import ExternalExportModal from "./components/app/ExternalExportModal.vue";
import { useI18n, type Locale } from "./i18n";
import { computed, ref, watch } from "vue";
import { AppStatusBar, TerminalPanel } from "./utils/app/lazyAppComponents";
import { useAppStartup } from "./composables/app/useAppStartup";
import { useAppState } from "./composables/app/useAppState";
import { useDuplicateNameHandling } from "./composables/common/useDuplicateNameHandling";
import { useDocumentationExamples } from "./composables/documentation/useDocumentationExamples";
import { useFileSessionRecovery } from "./composables/files/useFileSessionRecovery";
import { useExternalExport } from "./composables/files/useExternalExport";
import { usePastedRequest } from "./composables/requests/usePastedRequest";
import { useGitWorkspaceIntegration } from "./composables/git/useGitWorkspaceIntegration";
import { useDeveloperTools } from "./composables/developer-tools/useDeveloperTools";
import { useWorkspaceNavigation } from "./composables/workspaces/useWorkspaceNavigation";
import { useNativeMenuSync } from "./composables/app/useNativeMenuSync";
import { useEnvironments } from "./composables/environments/useEnvironments";
import { useEnvironmentActions } from "./composables/environments/useEnvironmentActions";
import { useFlowActions } from "./composables/flows/useFlowActions";
import { useWorkspaceActions } from "./composables/workspaces/useWorkspaceActions";
import { useSystemMetrics } from "./composables/developer-tools/useSystemMetrics";
import { useAppTheme } from "./composables/app/useAppTheme";
import { useWorkspaceFileHandler } from "./composables/workspaces/useWorkspaceFileHandler";
import {
  pendingFileSessionRecoveries,
  totalOpenFileSizeBytes,
} from "./composables/files/useFileSessions";
import type { Flow } from "./types/flows/flow";
import type { HttpMethod } from "./types/requests/http";
import type { ProtocolType } from "./types/requests/protocol";
import { externalRequestFromTab } from "./utils/files/externalExportPayload";

const appState = useAppState();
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
  handleCreateWorkspace,
  handleDeleteWorkspace,
  handleCreateFolder,
  handleDeleteFolder,
  handleCreateRequest,
  handleImportWorkspace,
  handleDeleteRequest,
  openFlow,
  handleSaveTabToCollection,
  handleSaveMultipleTabsToCollection,
  canSaveToCollection,
  canSaveMultipleToCollection,
  clearHistory,
  removeHistoryItem,
  history,
  handleSend,
  handleCancel,
  runPostRequestScript,
  saveRequestToFile,
  saveMultipleRequestsToFile,
  openRequestFile,
  isSidebarOpen,
  isLeftSidebarOpen,
  leftSidebarTab,
  onSelectHistory,
  onOpenSavedRequest,
  openRequestFromFile,
  closeAllTabs,
  handleSaveRequest,
  activeRun,
} = appState;
const isCreateRequestModalOpen = ref(false);
const isPasteRequestModalOpen = ref(false);
function openCreateRequestModal() {
  isCreateRequestModalOpen.value = true;
}

function handleConfirmCreateRequest(payload: {
  name: string;
  method: HttpMethod;
  protocol: ProtocolType;
}) {
  addNewTab({
    name: payload.name,
    method: payload.method,
    protocol: payload.protocol,
    url: "",
  });
}

const environmentState = useEnvironments();
const {
  activeEnvironment,
  environments: globalEnvironments,
  activeEnvId: globalActiveEnvId,
  deleteEnvironment,
  importEnvironment,
} = environmentState;
const {
  pendingImportRenames,
  pendingDuplicateNames,
  requestImportRenames,
  finishImportRenames,
  applyDuplicateNameRenames,
} = useDuplicateNameHandling(workspaces, globalEnvironments);
const activeEnvVariables = computed<Record<string, string>>(() =>
  Object.fromEntries(
    (activeEnvironment.value?.variables || [])
      .filter((variable) => variable.enabled !== false && variable.key.trim())
      .map((variable) => [variable.key.trim(), variable.value ?? ""]),
  ),
);
const environmentActions = useEnvironmentActions();
const {
  modalKind: environmentModalKind,
  openModal,
  openDeleteActive,
  openDeleteById,
  exportActiveEnvironment,
  exportEnvironmentById,
  cycleEnvironment,
  importEnvironmentFromFile,
} = environmentActions;

const flowActions = useFlowActions({
  workspaces,
  activeWorkspaceId,
  tabs,
  openFlow,
  closeTab,
});
const {
  flows,
  flowToDelete,
  createFlow,
  importFlow,
  exportFlowById,
  promptDeleteFlow,
  cancelDeleteFlow,
  confirmDeleteFlow,
} = flowActions;

const activeFlowCode = computed(() => {
  const tab = activeTab.value;
  if (!tab?.flowId) return null;
  const workspace =
    workspaces.value.find(
      (item) => item.id === (tab.workspaceId || activeWorkspaceId.value),
    ) ||
    workspaces.value.find((item) =>
      item.flows?.some((flow) => flow.id === tab.flowId),
    );
  const flow = workspace?.flows?.find((item) => item.id === tab.flowId);
  if (!workspace || !flow) return null;

  const requests: Array<
    (typeof workspace.requests)[number] & { flowStepNumber: number }
  > = [];
  const missingRequestIds: string[] = [];
  flow.steps.forEach((step, index) => {
    const request = workspace.requests.find(
      (item) => item.id === step.requestId,
    );
    if (request) requests.push({ ...request, flowStepNumber: index + 1 });
    else missingRequestIds.push(step.requestId);
  });
  return { flow, requests, missingRequestIds };
});
// Conectando com as ações e estados compartilhados do workspace
const workspaceActions = useWorkspaceActions();
const {
  isCreateWorkspaceModalOpen,
  workspaceToDelete,
  promptDeleteWorkspace,
  cancelDeleteWorkspace,
} = workspaceActions;

const appTheme = useAppTheme();
const { themeMode, setTheme } = appTheme;
const { t, setLocale } = useI18n();
const {
  memoryUsage,
  cpuUsage,
  storageUsage,
  processId,
  runtimeSeconds,
  formatBytes,
} = useSystemMetrics();

const workspaceFileHandler = useWorkspaceFileHandler({
  workspaces,
  tabs,
  closeTab,
  activeWorkspaceId,
  environments,
  activeEnvId,
  importWorkspace: handleImportWorkspace,
  requestImportRenames: (details) => requestImportRenames(details),
});
const {
  importWorkspaceFromFile: triggerImportFromHeader,
  exportActiveWorkspace: triggerExportWorkspaceFromHeader,
  exportWorkspaceById: triggerExportWorkspaceById,
  handleWorkspaceImport,
  removeWorkspaceFromMemory,
} = workspaceFileHandler;

const gitWorkspaceIntegration = useGitWorkspaceIntegration({
  workspaces,
  activeWorkspaceId,
  tabs,
  activeTabId,
  environments: globalEnvironments,
  addNewTab,
  handleImportWorkspace,
  handleCreateWorkspace,
  onOpenSavedRequest,
  openFlow,
  openEnvironmentVariables: (environmentId) =>
    openEnvironmentVariables(environmentId),
});
const {
  gitHistoryRefreshKey,
  hasActiveGitRepository,
  isGitCloneModalOpen,
  activeWorkspaceGitStatus,
  openGitCloneModal,
  openGitHistory,
  openGitFileHistory,
  handleGitRepositoryCloned,
  openGitFile,
  renameGitFile,
  reloadWorkspaceAfterGitFileSave,
  updateWorkspaceProjectPath,
  reloadWorkspaceProject,
  openGitDiff,
  openMarkdownFile,
  updateActiveWorkspaceGitStatus,
} = gitWorkspaceIntegration;

useNativeMenuSync({
  workspaces,
  activeWorkspaceId,
  flows,
  history,
  environments: globalEnvironments,
  activeEnvironment,
  activeEnvId: globalActiveEnvId,
});

const developerTools = useDeveloperTools({
  tabs,
  activeRun,
  workspaces,
  activeTab,
  refreshGitHistory: () => {
    gitHistoryRefreshKey.value += 1;
  },
});
const {
  activeBottomPanel,
  gitOutputEntries,
  gitLogLevel,
  gitActionStatus,
  postRequestConsoleEntries,
  isTerminalOpen,
  isTerminalInitialized,
  requestStatus,
  toggleDevToolsPanel,
  clearPostRequestConsole,
  appendGitOutput,
  clearGitOutput,
  updateGitLogLevel,
  showGitActionStatus,
} = developerTools;

const workspaceNavigation = useWorkspaceNavigation({
  app: {
    tabs,
    activeTabId,
    workspaces,
    activeWorkspaceId,
    activeEnvId,
    addNewTab,
    closeTab,
    handleCreateWorkspace,
    handleDeleteWorkspace,
  },
  environments: {
    environments: globalEnvironments,
    activeEnvId: globalActiveEnvId,
    deleteEnvironment,
  },
  environmentActions: { cycleEnvironment },
  workspaceActions: {
    isCreateWorkspaceModalOpen,
    workspaceToDelete,
    promptDeleteWorkspace,
    cancelDeleteWorkspace,
  },
});
const {
  executeDeleteWorkspace,
  executeCreateWorkspace,
  openSettingsTab,
  openDocumentationTab,
  openEnvironmentVariables,
  closeEnvironmentVariableTabs,
  selectEnvironment,
  deleteEnvironmentAndSyncWorkspaces,
  changeEnvironment,
  changeWorkspace,
  promptDeleteWorkspaceById,
} = workspaceNavigation;

const {
  fileRecoveryIssues,
  restorePersistedFileSessions,
  keepRecoveredStructure,
  discardRecoveredStructure,
} = useFileSessionRecovery({
  tabs,
  workspaces,
  environments: globalEnvironments,
  addNewTab,
  closeTab,
  openFlow,
  deleteEnvironment,
  removeWorkspaceFromMemory,
});
const { openPastedRequest } = usePastedRequest({
  tabs,
  activeWorkspaceId,
  isPasteRequestModalOpen,
  addNewTab,
  setActiveTab: (tabId) => {
    activeTabId.value = tabId;
  },
});
const { openDocumentationFileCopy } = useDocumentationExamples({
  workspaces,
  environments: globalEnvironments,
  activeWorkspaceId,
  addNewTab,
  handleWorkspaceImport,
  importEnvironment,
  openEnvironmentVariables: (environmentId) =>
    openEnvironmentVariables(environmentId),
  openFlow,
});

const externalExportActions = useExternalExport();
const {
  selection: externalExportSelection,
  selectedTarget: externalExportTarget,
  isExporting: isExternalExporting,
  error: externalExportError,
  targets: externalExportTargets,
} = externalExportActions;

function openExternalRequestExport() {
  const requests = tabs.value
    .filter((tab) => !tab.documentation && !tab.isSettings)
    .map(externalRequestFromTab);
  if (!requests.length) return;
  externalExportActions.openExport({
    context: "request",
    name: requests.length === 1 ? requests[0].name : "Requests",
    payload: requests,
  });
}

function openExternalWorkspaceExport(workspaceId = activeWorkspaceId.value) {
  const workspace = workspaces.value.find((item) => item.id === workspaceId);
  if (!workspace) return;
  externalExportActions.openExport({
    context: "workspace",
    name: workspace.name,
    payload: workspace,
  });
}

function openExternalEnvironmentExport(environmentId = globalActiveEnvId.value) {
  const environment = globalEnvironments.value.find(
    (item) => item.id === environmentId,
  );
  if (!environment) return;
  externalExportActions.openExport({
    context: "environment",
    name: environment.name,
    payload: environment,
  });
}

function openExternalFlowExport(flowId: string) {
  const owner = workspaces.value.find((item) =>
    item.flows?.some((flow) => flow.id === flowId),
  );
  const flow = owner?.flows?.find((item) => item.id === flowId);
  if (!owner || !flow) return;
  externalExportActions.openExport({
    context: "flow",
    name: flow.name,
    payload: { flow, workspace: owner },
  });
}

const { isAppReady, isAppLoadingVisible, loadingProgress, loadingStatusText } =
  useAppStartup({
    nativeMenuActions: {
      "native-menu:new-request": openCreateRequestModal,
      "native-menu:paste-request": () => {
        isPasteRequestModalOpen.value = true;
      },
      "native-menu:close-request": () => closeTab(activeTabId.value),
      "native-menu:close-all-requests": closeAllTabs,
      "native-menu:rename-tab": () => {
        const tab = activeTab.value;
        if (tab && !tab.isSettings && !tab.documentation) {
          window.dispatchEvent(new CustomEvent("tabbar:rename-active"));
        }
      },
      "native-menu:duplicate-tab": () => {
        const tab = activeTab.value;
        if (
          tab &&
          !tab.environmentId &&
          !tab.isSettings &&
          !tab.documentation
        ) {
          duplicateTab(tab.id);
        }
      },
      "native-menu:open-request": () =>
        openRequestFile(openRequestFromFile, true),
      "native-menu:import-external-requests": () =>
        appState.openExternalRequestFile(openRequestFromFile, true),
      "native-menu:import-external-workspace":
        workspaceFileHandler.importExternalWorkspace,
      "native-menu:import-external-environment":
        environmentActions.importExternalEnvironments,
      "native-menu:import-external-flow": flowActions.importExternalFlow,
      "native-menu:export-external-requests": openExternalRequestExport,
      "native-menu:export-external-workspace": () =>
        openExternalWorkspaceExport(),
      "native-menu:export-external-environment": () =>
        openExternalEnvironmentExport(),
      "native-menu:save-request": handleSaveRequest,
      "native-menu:save-multiple-requests": () =>
        saveMultipleRequestsToFile(tabs.value),
      "native-menu:save-to-collection": () =>
        handleSaveTabToCollection(activeTabId.value),
      "native-menu:save-multiple-to-collection":
        handleSaveMultipleTabsToCollection,
      "native-menu:new-workspace": () => {
        isCreateWorkspaceModalOpen.value = true;
      },
      "native-menu:clone-workspace-from-git": openGitCloneModal,
      "native-menu:import-workspace": triggerImportFromHeader,
      "native-menu:next-workspace": () => changeWorkspace(1),
      "native-menu:previous-workspace": () => changeWorkspace(-1),
      "native-menu:export-workspace": triggerExportWorkspaceFromHeader,
      "native-menu:delete-workspace": () => {
        if (workspaces.value.length <= 1) {
          alertTitle.value = "Cannot Delete Workspace";
          alertMessage.value =
            "You must have at least one workspace. The last workspace cannot be deleted.";
          isAlertModalOpen.value = true;
          return;
        }
        const activeWorkspace = workspaces.value.find(
          (workspace) => workspace.id === activeWorkspaceId.value,
        );
        if (activeWorkspace) promptDeleteWorkspace(activeWorkspace);
      },
      "native-menu:about-carteiro": openAbout,
      "native-menu:cookie-manager": () => {
        isCookieManagerOpen.value = true;
      },
      "native-menu:open-documentation": () => openDocumentationTab(),
      "native-menu:release-notes": () => openDocumentationTab("release-notes"),
      "native-menu:open-settings": openSettingsTab,
      "native-menu:new-environment": () => openModal("create"),
      "native-menu:add-variable": () => openModal("add-variable"),
      "native-menu:import-environment": importEnvironmentFromFile,
      "native-menu:export-active-environment": exportActiveEnvironment,
      "native-menu:next-environment": () => changeEnvironment(1),
      "native-menu:previous-environment": () => changeEnvironment(-1),
      "native-menu:delete-active-environment": openDeleteActive,
      "native-menu:theme-dark": () => setTheme("dark-default"),
      "native-menu:theme-light": () => setTheme("light-default"),
      "native-menu:theme-system": () => setTheme("system"),
      "native-menu:toggle-dev-tools": toggleDevToolsPanel,
      "native-menu:new-flow": createFlow,
      "native-menu:import-flow": importFlow,
      "native-menu:clear-history": clearHistory,
    },
    onDynamicMenuAction: (action, id) => {
      if (action === "language") setLocale(id as Locale);
      else if (action === "export-environment") exportEnvironmentById(id);
      else if (action === "delete-environment") openDeleteById(id);
      else if (action === "export-workspace") triggerExportWorkspaceById(id);
      else if (action === "delete-workspace") promptDeleteWorkspaceById(id);
      else if (action === "export-flow") exportFlowById(id);
      else if (action === "export-external-workspace")
        openExternalWorkspaceExport(id);
      else if (action === "export-external-environment")
        openExternalEnvironmentExport(id);
      else if (action === "export-external-flow")
        openExternalFlowExport(id);
      else if (action === "delete-flow") promptDeleteFlow(id);
      else if (action === "delete-history") removeHistoryItem(id);
    },
    onResize: closeSidebarOnCompactViewport,
    restoreFileSessions: restorePersistedFileSessions,
    onFileRecoveryError: () => {
      fileRecoveryIssues.value = [...pendingFileSessionRecoveries.value];
    },
  });

const isAboutOpen = ref(false);
const isCookieManagerOpen = ref(false);
const isAlertModalOpen = ref(false);
const alertMessage = ref("");
const alertTitle = ref("");

function openAbout() {
  isAboutOpen.value = true;
}

function closeSidebarOnCompactViewport() {
  if (window.innerWidth <= 640) isLeftSidebarOpen.value = false;
}

watch(
  activeTab,
  (newTab) => {
    if (!newTab) return;

    if (newTab.gitFileEditor) {
      if (newTab.gitFileEditor.workspaceId !== activeWorkspaceId.value) {
        activeWorkspaceId.value = newTab.gitFileEditor.workspaceId;
      }
      leftSidebarTab.value = "git-files";
      isLeftSidebarOpen.value = true;
      return;
    }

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

    const tabWorkspaceId =
      newTab.gitFileHistory?.workspaceId ||
      newTab.gitHistory?.workspaceId ||
      newTab.gitDiff?.workspaceId ||
      newTab.markdownEditor?.workspaceId;
    if (tabWorkspaceId && tabWorkspaceId !== activeWorkspaceId.value) {
      activeWorkspaceId.value = tabWorkspaceId;
    }
    if (newTab.markdownEditor) leftSidebarTab.value = "git-files";
  },
  { immediate: true },
);

const modalOptions = {
  isAboutOpen,
  isCookieManagerOpen,
  activeTab,
  isCreateWorkspaceModalOpen,
  isGitCloneModalOpen,
  isPasteRequestModalOpen,
  isCreateRequestModalOpen,
  isAlertModalOpen,
  alertTitle,
  alertMessage,
  fileRecoveryIssues,
  workspaces,
  flowToDelete,
  workspaceToDelete,
  pendingImportRenames,
  pendingDuplicateNames,
  environmentModalOpen: computed(() => Boolean(environmentModalKind.value)),
  finishImportRenames,
  applyDuplicateNameRenames,
  cancelDeleteFlow,
  confirmDeleteFlow,
  cancelDeleteWorkspace,
  executeDeleteWorkspace,
  executeCreateWorkspace,
  handleGitRepositoryCloned,
  deleteEnvironmentAndSyncWorkspaces,
  keepRecoveredStructure,
  discardRecoveredStructure,
  openPastedRequest,
  handleConfirmCreateRequest,
};
</script>

<template>
  <div
    class="app-layout"
    :class="{ 'app-layout--loading': isAppLoadingVisible && !isAppReady }"
  >
    <AppNavigation
      :app="appState"
      :theme="appTheme"
      :developer-tools="developerTools"
      :environments="environmentState"
      :environment-actions="environmentActions"
      :flows="flowActions"
      :git="gitWorkspaceIntegration"
      :workspace-actions="workspaceActions"
      :workspace-files="workspaceFileHandler"
      :navigation="workspaceNavigation"
      :open-about="openAbout"
      @new-request="openCreateRequestModal"
      @paste-request="isPasteRequestModalOpen = true"
      @cookie-manager="isCookieManagerOpen = true"
      @external-export="externalExportActions.openExport"
    >
      <EmptyStateView
        v-if="tabs.length === 0 || !activeTab"
        @new-request="openCreateRequestModal()"
        @open-request="openRequestFile(openRequestFromFile, true)"
      />

      <AppTabWorkspace
        v-else
        :tab="activeTab"
        :theme-mode="themeMode"
        :active-env-variables="activeEnvVariables"
        :global-environments="globalEnvironments"
        :workspaces="workspaces"
        :active-workspace-id="activeWorkspaceId"
        :active-flow-code="activeFlowCode"
        :is-sidebar-open="isSidebarOpen"
        :git-history-refresh-key="gitHistoryRefreshKey"
        :set-theme="setTheme"
        :open-documentation-file-copy="openDocumentationFileCopy"
        :open-git-diff="openGitDiff"
        :open-git-file-history="openGitFileHistory"
        :reload-workspace-after-git-file-save="reloadWorkspaceAfterGitFileSave"
        :handle-send="handleSend"
        :handle-cancel="handleCancel"
        :run-post-request-script="runPostRequestScript"
        @close-sidebar="isSidebarOpen = false"
        @cookie-manager="isCookieManagerOpen = true"
        @compact-viewport="isLeftSidebarOpen = false"
      />
    </AppNavigation>

    <TerminalPanel
      v-if="isTerminalInitialized"
      :is-open="isTerminalOpen"
      :active-view="activeBottomPanel"
      :console-entries="postRequestConsoleEntries"
      :git-entries="gitOutputEntries"
      :git-log-level="gitLogLevel"
      :memory-usage="memoryUsage"
      :cpu-usage="cpuUsage"
      :storage-usage="storageUsage"
      :process-id="processId"
      :runtime-seconds="runtimeSeconds"
      :open-files-size="totalOpenFileSizeBytes"
      :format-bytes="formatBytes"
      @select-view="activeBottomPanel = $event"
      @clear-console="clearPostRequestConsole"
      @clear-git-output="clearGitOutput"
      @update-git-log-level="updateGitLogLevel"
      @toggle="isTerminalOpen = false"
    />

    <AppStatusBar
      :theme-mode="themeMode"
      @set-theme="setTheme"
      :request-status="requestStatus"
      :git-action-status="gitActionStatus"
      :workspaces="workspaces"
      :active-workspace-id="activeWorkspaceId"
      :active-environment-name="activeEnvironment?.name || t('status.default')"
      :environments="globalEnvironments"
      :active-env-id="globalActiveEnvId"
      @select-env="selectEnvironment"
      :tab-count="tabs.length"
      :dev-tools-open="isTerminalOpen"
      :git-connected="
        Boolean(
          activeWorkspaceGitStatus?.workspaceId === activeWorkspaceId &&
          activeWorkspaceGitStatus?.isRepository,
        )
      "
      :git-branch="
        activeWorkspaceGitStatus?.workspaceId === activeWorkspaceId
          ? activeWorkspaceGitStatus.branch
          : ''
      "
      @select-workspace="activeWorkspaceId = $event"
      @toggle-dev-tools="toggleDevToolsPanel"
    />

    <ModalHost :options="modalOptions" />
    <ExternalExportModal
      v-if="externalExportSelection"
      :targets="externalExportTargets"
      :context="externalExportSelection.context"
      :selected-target="externalExportTarget"
      :is-exporting="isExternalExporting"
      :error="externalExportError"
      @update:selected-target="externalExportTarget = $event"
      @close="externalExportActions.closeExport"
      @confirm="externalExportActions.confirmExport"
    />

    <WindowResizeHandles />

    <AppLoadingScreen
      v-if="isAppLoadingVisible"
      :progress="loadingProgress"
      :status-text="loadingStatusText"
      :is-fading-out="isAppReady"
    />
  </div>
</template>

<style>
@import "./styles/app/app-shell.css";
@import "./styles/common/modal-controls.css";
</style>
