<!-- src/App.vue -->
<script setup lang="ts">
import EmptyStateView from "./components/app/EmptyStateView.vue";
import AppFooter from "./components/app/AppFooter.vue";
import AppGlobalOverlays from "./components/app/AppGlobalOverlays.vue";
import AppTabWorkspace from "./components/app/AppTabWorkspace.vue";
import EditorGroupTree from "./components/app/EditorGroupTree.vue";
import AppNavigation from "./components/app/AppNavigation.vue";
import RightSidebar from "./components/app/RightSidebar.vue";
import { TerminalPanel } from "./utils/app/lazyAppComponents";
import { useI18n } from "./i18n";
import { computed, ref } from "vue";
import { useMenuKeyboard } from "./composables/common/useMenuKeyboard";
import { useAppStartup } from "./composables/app/useAppStartup";
import { useAppState } from "./composables/app/useAppState";
import { useDuplicateNameHandling } from "./composables/common/useDuplicateNameHandling";
import { useDocumentationExamples } from "./composables/documentation/useDocumentationExamples";
import { useFileSessionRecovery } from "./composables/files/useFileSessionRecovery";
import { useExternalExport } from "./composables/files/useExternalExport";
import { useAppExternalExport } from "./composables/app/useAppExternalExport";
import { useActiveTabWorkspaceSync } from "./composables/app/useActiveTabWorkspaceSync";
import { useAppNativeMenuActions } from "./composables/app/useAppNativeMenuActions";
import { usePastedRequest } from "./composables/requests/usePastedRequest";
import { useGitWorkspaceIntegration } from "./composables/git/useGitWorkspaceIntegration";
import { useDeveloperTools } from "./composables/developer-tools/useDeveloperTools";
import { useWorkspaceNavigation } from "./composables/workspaces/useWorkspaceNavigation";
import { useNativeMenuSync } from "./composables/app/useNativeMenuSync";
import { useEnvironments } from "./composables/environments/useEnvironments";
import { useEnvironmentActions } from "./composables/environments/useEnvironmentActions";
import { useFlowActions } from "./composables/flows/useFlowActions";
import { useActiveFlowCode } from "./composables/flows/useActiveFlowCode";
import { useWorkspaceActions } from "./composables/workspaces/useWorkspaceActions";
import { useSystemMetrics } from "./composables/developer-tools/useSystemMetrics";
import { useAppTheme } from "./composables/app/useAppTheme";
import { useWorkspaceFileHandler } from "./composables/workspaces/useWorkspaceFileHandler";
import {
  pendingFileSessionRecoveries,
  totalOpenFileSizeBytes,
} from "./composables/files/useFileSessions";
import type { HttpMethod } from "./types/requests/http";
import type { ProtocolType } from "./types/requests/protocol";
import type { StatusBarProps } from "./types/app/statusBar";
import type { TerminalPanelProps } from "./types/developer-tools/terminal";

const appState = useAppState();
useMenuKeyboard(ref(document.body));
const responseExecutions = computed(() => appState.tabs.value.flatMap(tab =>
  [tab.execution, tab.previousExecution].filter((execution): execution is NonNullable<typeof execution> => !!execution),
).filter((execution, index, all) => all.findIndex(item => item.id === execution.id) === index));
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
const isAboutOpen = ref(false);
const isCookieManagerOpen = ref(false);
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
const { modalKind: environmentModalKind } = environmentActions;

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
  promptDeleteFlow,
  cancelDeleteFlow,
  confirmDeleteFlow,
} = flowActions;

const activeFlowCode = useActiveFlowCode({
  activeTab,
  workspaces,
  activeWorkspaceId,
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
const { t } = useI18n();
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
const appFooterStatus = computed<StatusBarProps>(() => ({
  themeMode: themeMode.value,
  requestStatus: requestStatus.value,
  gitActionStatus: gitActionStatus.value,
  workspaces: workspaces.value,
  activeWorkspaceId: activeWorkspaceId.value,
  activeEnvironmentName:
    activeEnvironment.value?.name || t("status.default"),
  environments: globalEnvironments.value,
  activeEnvId: globalActiveEnvId.value,
  tabCount: tabs.value.length,
  devToolsOpen: isTerminalOpen.value,
  gitConnected: Boolean(
    activeWorkspaceGitStatus.value?.workspaceId === activeWorkspaceId.value &&
      activeWorkspaceGitStatus.value?.isRepository,
  ),
  gitBranch:
    activeWorkspaceGitStatus.value?.workspaceId === activeWorkspaceId.value
      ? activeWorkspaceGitStatus.value.branch
      : "",
}));
const developerToolsPanel = computed<TerminalPanelProps>(() => ({
  isOpen: isTerminalOpen.value,
  activeView: activeBottomPanel.value,
  consoleEntries: postRequestConsoleEntries.value,
  gitEntries: gitOutputEntries.value,
  gitLogLevel: gitLogLevel.value,
  memoryUsage: memoryUsage.value,
  cpuUsage: cpuUsage.value,
  storageUsage: storageUsage.value,
  processId: processId.value,
  runtimeSeconds: runtimeSeconds.value,
  openFilesSize: totalOpenFileSizeBytes.value,
  formatBytes,
}));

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
  environmentActions: {
    cycleEnvironment: environmentActions.cycleEnvironment,
  },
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
  openEnvironmentVariables,
  closeEnvironmentVariableTabs,
  selectEnvironment,
  deleteEnvironmentAndSyncWorkspaces,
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
  credentialFindings: externalExportCredentialFindings,
  includeCredentials: externalExportIncludeCredentials,
  targets: externalExportTargets,
} = externalExportActions;
const {
  openExternalRequestExport,
  openExternalWorkspaceExport,
  openExternalEnvironmentExport,
  openExternalFlowExport,
} = useAppExternalExport({
  tabs,
  workspaces,
  activeWorkspaceId,
  environments: globalEnvironments,
  activeEnvironmentId: globalActiveEnvId,
  actions: externalExportActions,
});

const appNativeMenuActions = useAppNativeMenuActions({
  appState,
  appTheme,
  developerTools,
  environmentActions,
  flows: flowActions,
  git: gitWorkspaceIntegration,
  workspaceActions,
  workspaceFiles: workspaceFileHandler,
  navigation: workspaceNavigation,
  isAboutOpen,
  isCookieManagerOpen,
  isPasteRequestModalOpen,
  openCreateRequestModal,
  openExternalRequestExport,
  openExternalWorkspaceExport,
  openExternalEnvironmentExport,
  openExternalFlowExport,
});
const { isAppReady, isAppLoadingVisible, loadingProgress, loadingStatusText } =
  useAppStartup({
    nativeMenuActions: appNativeMenuActions.nativeMenuActions,
    onDynamicMenuAction: appNativeMenuActions.onDynamicMenuAction,
    onResize: closeSidebarOnCompactViewport,
    restoreFileSessions: restorePersistedFileSessions,
    onFileRecoveryError: () => {
      fileRecoveryIssues.value = [...pendingFileSessionRecoveries.value];
    },
  });

function openAbout() {
  isAboutOpen.value = true;
}

function closeSidebarOnCompactViewport() {
  if (window.innerWidth <= 640) isLeftSidebarOpen.value = false;
}

useActiveTabWorkspaceSync({
  activeTab,
  activeWorkspaceId,
  leftSidebarTab,
  isLeftSidebarOpen,
});

const modalOptions = {
  isAboutOpen,
  isCookieManagerOpen,
  activeTab,
  isCreateWorkspaceModalOpen,
  isGitCloneModalOpen,
  isPasteRequestModalOpen,
  isCreateRequestModalOpen,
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

      <EditorGroupTree
        v-else
        :node="appState.editorLayout.value"
        :app="appState"
        @new-request="openCreateRequestModal"
      >
        <template #default="{ tab }">
          <AppTabWorkspace
            :tab="tab"
            :executions="responseExecutions"
            :theme-mode="themeMode"
            :active-env-variables="activeEnvVariables"
            :global-environments="globalEnvironments"
            :workspaces="workspaces"
            :active-workspace-id="activeWorkspaceId"
            :git-history-refresh-key="gitHistoryRefreshKey"
            :set-theme="setTheme"
            :open-documentation-file-copy="openDocumentationFileCopy"
            :open-git-diff="openGitDiff"
            :open-git-file-history="openGitFileHistory"
            :reload-workspace-after-git-file-save="reloadWorkspaceAfterGitFileSave"
            :handle-send="handleSend"
            :handle-cancel="handleCancel"
            :run-post-request-script="runPostRequestScript"
            @cookie-manager="isCookieManagerOpen = true"
            @compact-viewport="isLeftSidebarOpen = false"
          />
        </template>
      </EditorGroupTree>

      <template #bottom-panel>
        <TerminalPanel
          v-if="isTerminalInitialized"
          :is-open="developerToolsPanel.isOpen"
          :active-view="developerToolsPanel.activeView"
          :console-entries="developerToolsPanel.consoleEntries"
          :git-entries="developerToolsPanel.gitEntries"
          :git-log-level="developerToolsPanel.gitLogLevel"
          :memory-usage="developerToolsPanel.memoryUsage"
          :cpu-usage="developerToolsPanel.cpuUsage"
          :storage-usage="developerToolsPanel.storageUsage"
          :process-id="developerToolsPanel.processId"
          :runtime-seconds="developerToolsPanel.runtimeSeconds"
          :open-files-size="developerToolsPanel.openFilesSize"
          :format-bytes="developerToolsPanel.formatBytes"
          @select-view="activeBottomPanel = $event"
          @clear-console="clearPostRequestConsole"
          @clear-git-output="clearGitOutput"
          @update-git-log-level="updateGitLogLevel"
          @toggle="isTerminalOpen = false"
        />
      </template>

      <template #right-sidebar>
        <RightSidebar
          v-model:is-open="isSidebarOpen"
          :tab="activeTab"
          :flow="activeFlowCode?.flow"
          :flow-requests="activeFlowCode?.requests"
          :missing-flow-request-ids="activeFlowCode?.missingRequestIds"
          :env-variables="activeEnvVariables"
        />
      </template>
    </AppNavigation>

    <AppFooter
      :status="appFooterStatus"
      @set-theme="setTheme"
      @select-workspace="activeWorkspaceId = $event"
      @select-env="selectEnvironment"
      @toggle-dev-tools="toggleDevToolsPanel"
    />

    <AppGlobalOverlays
      :modal-options="modalOptions"
      :external-export-selection="externalExportSelection"
      :external-export-targets="externalExportTargets"
      :external-export-target="externalExportTarget"
      :is-external-exporting="isExternalExporting"
      :external-export-error="externalExportError"
      :external-export-credential-findings="externalExportCredentialFindings"
      :external-export-include-credentials="externalExportIncludeCredentials"
      :is-app-loading-visible="isAppLoadingVisible"
      :is-app-ready="isAppReady"
      :loading-progress="loadingProgress"
      :loading-status-text="loadingStatusText"
      @update:external-export-target="externalExportTarget = $event"
      @update:external-export-include-credentials="
        externalExportIncludeCredentials = $event
      "
      @close-external-export="externalExportActions.closeExport"
      @confirm-external-export="externalExportActions.confirmExport"
    />
  </div>
</template>

<style>
@import "./styles/app/app-shell.css";
@import "./styles/common/modal-controls.css";
</style>
