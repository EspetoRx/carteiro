<script setup lang="ts">
import type { useAppState } from "../../composables/app/useAppState";
import type { useAppTheme } from "../../composables/app/useAppTheme";
import type { useDeveloperTools } from "../../composables/developer-tools/useDeveloperTools";
import type { useEnvironments } from "../../composables/environments/useEnvironments";
import type { useEnvironmentActions } from "../../composables/environments/useEnvironmentActions";
import type { useFlowActions } from "../../composables/flows/useFlowActions";
import type { useGitWorkspaceIntegration } from "../../composables/git/useGitWorkspaceIntegration";
import type { useWorkspaceActions } from "../../composables/workspaces/useWorkspaceActions";
import type { useWorkspaceFileHandler } from "../../composables/workspaces/useWorkspaceFileHandler";
import type { useWorkspaceNavigation } from "../../composables/workspaces/useWorkspaceNavigation";
import { AppHeader, LeftSidebar, TabBar } from "../../utils/app/lazyAppComponents";
import { externalRequestFromTab } from "../../utils/files/externalExportPayload";

const props = defineProps<{
  app: ReturnType<typeof useAppState>;
  theme: ReturnType<typeof useAppTheme>;
  developerTools: ReturnType<typeof useDeveloperTools>;
  environments: ReturnType<typeof useEnvironments>;
  environmentActions: ReturnType<typeof useEnvironmentActions>;
  flows: ReturnType<typeof useFlowActions>;
  git: ReturnType<typeof useGitWorkspaceIntegration>;
  workspaceActions: ReturnType<typeof useWorkspaceActions>;
  workspaceFiles: ReturnType<typeof useWorkspaceFileHandler>;
  navigation: ReturnType<typeof useWorkspaceNavigation>;
  openAbout: () => void;
}>();
const emit = defineEmits<{
  (event: "new-request"): void;
  (event: "paste-request"): void;
  (event: "cookie-manager"): void;
  (
    event: "external-export",
    selection: {
      context: "request" | "workspace" | "environment" | "flow";
      name: string;
      payload: unknown;
    },
  ): void;
}>();

const {
  tabs,
  activeTabId,
  activeTab,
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
  handleDeleteWorkspace,
  handleCreateFolder,
  handleDeleteFolder,
  handleCreateRequest,
  handleDeleteRequest,
  openFlow,
  handleSaveTabToCollection,
  handleSaveMultipleTabsToCollection,
  canSaveToCollection,
  canSaveMultipleToCollection,
  clearHistory,
  removeHistoryItem,
  history,
  saveRequestToFile,
  saveMultipleRequestsToFile,
  openRequestFile,
  openExternalRequestFile,
  isLeftSidebarOpen,
  leftSidebarTab,
  onSelectHistory,
  onOpenSavedRequest,
  openRequestFromFile,
  closeAllTabs,
  handleSaveRequest,
} = props.app;
const { themeMode, setTheme } = props.theme;
const { isTerminalOpen, gitLogLevel, appendGitOutput, showGitActionStatus } =
  props.developerTools;
const {
  environments: globalEnvironments,
  activeEnvId: globalActiveEnvId,
} = props.environments;
const {
  openDeleteActive,
  openDeleteById,
  exportActiveEnvironment,
  exportEnvironmentById,
  importEnvironmentFromFile,
} = props.environmentActions;
const { flows, createFlow, importFlow, exportFlowById, promptDeleteFlow } =
  props.flows;
const {
  hasActiveGitRepository,
  openGitCloneModal,
  openGitDiff,
  openGitHistory,
  openMarkdownFile,
  openGitFile,
  renameGitFile,
  updateActiveWorkspaceGitStatus,
  updateWorkspaceProjectPath,
  reloadWorkspaceProject,
} = props.git;
const { isCreateWorkspaceModalOpen, promptDeleteWorkspace } =
  props.workspaceActions;
const {
  exportActiveWorkspace: triggerExportWorkspaceFromHeader,
  exportWorkspaceById: triggerExportWorkspaceById,
  handleWorkspaceImport,
} = props.workspaceFiles;
const {
  openSettingsTab,
  openDocumentationTab,
  openEnvironmentVariables,
  selectEnvironment,
  changeEnvironment,
  changeWorkspace,
  promptDeleteWorkspaceById,
} = props.navigation;

function exportExternalRequests() {
  const requests = tabs.value
    .filter((tab) => !tab.documentation && !tab.isSettings)
    .map(externalRequestFromTab);
  if (!requests.length) return;
  emit("external-export", {
    context: "request",
    name: requests.length === 1 ? requests[0].name : "Requests",
    payload: requests,
  });
}

function exportExternalWorkspace(id: string) {
  const workspace = workspaces.value.find((item) => item.id === id);
  if (!workspace) return;
  emit("external-export", {
    context: "workspace",
    name: workspace.name,
    payload: workspace,
  });
}

function exportExternalEnvironment(id: string) {
  const environment = globalEnvironments.value.find((item) => item.id === id);
  if (!environment) return;
  emit("external-export", {
    context: "environment",
    name: environment.name,
    payload: environment,
  });
}

function exportExternalFlow(id: string) {
  const owner = workspaces.value.find((item) =>
    item.flows?.some((flow) => flow.id === id),
  );
  const flow = owner?.flows?.find((item) => item.id === id);
  if (!owner || !flow) return;
  emit("external-export", {
    context: "flow",
    name: flow.name,
    payload: { flow, workspace: owner },
  });
}
</script>

<template>
  <AppHeader
    :tab-count="tabs.length"
    :can-save-to-collection="canSaveToCollection"
    :can-save-multiple-to-collection="canSaveMultipleToCollection"
    :theme-mode="themeMode"
    :workspaces="workspaces"
    :active-workspace-id="activeWorkspaceId"
    :environments="globalEnvironments"
    :active-env-id="globalActiveEnvId"
    @select-env="selectEnvironment"
    @create-env="environmentActions.openModal('create')"
    @add-variable="environmentActions.openModal('add-variable')"
    @import-env="importEnvironmentFromFile"
    @import-external-env="environmentActions.importExternalEnvironments"
    @export-active-env="exportActiveEnvironment"
    @export-env="exportEnvironmentById"
    @export-external-active-env="
      activeEnvId && exportExternalEnvironment(activeEnvId)
    "
    @export-external-env="exportExternalEnvironment"
    @delete-active-env="openDeleteActive"
    @delete-env="openDeleteById"
    @next-env="changeEnvironment(1)"
    @previous-env="changeEnvironment(-1)"
    :flows="flows"
    :history="history"
    @create-flow="createFlow"
    @import-flow="importFlow"
    @import-external-flow="props.flows.importExternalFlow"
    @export-flow="exportFlowById"
    @export-external-flow="exportExternalFlow"
    @delete-flow="promptDeleteFlow"
    @select-history="onSelectHistory"
    @delete-history="removeHistoryItem"
    @clear-history="clearHistory"
    @new-tab="emit('new-request')"
    @export-external-requests="exportExternalRequests"
    @paste-request="emit('paste-request')"
    @close-tab="closeTab(activeTabId)"
    @close-all-tabs="closeAllTabs"
    @open="openRequestFile(openRequestFromFile, true)"
    @import-requests="openExternalRequestFile(openRequestFromFile, true)"
    @save="handleSaveRequest()"
    @save-multiple="saveMultipleRequestsToFile(tabs)"
    @save-to-collection="handleSaveTabToCollection(activeTabId)"
    @save-multiple-to-collection="handleSaveMultipleTabsToCollection"
    :current-url="activeTab?.url || ''"
    :dev-tools-open="isTerminalOpen"
    @cookie-manager="emit('cookie-manager')"
    @documentation="openDocumentationTab()"
    @release-notes="openDocumentationTab('release-notes')"
    @settings="openSettingsTab"
    @about="openAbout"
    @set-theme="setTheme"
    @toggle-dev-tools="developerTools.toggleDevToolsPanel"
    @create-workspace="isCreateWorkspaceModalOpen = true"
    @clone-workspace-from-git="openGitCloneModal"
    @select-workspace="activeWorkspaceId = $event"
    @import-workspace="workspaceFiles.importWorkspaceFromFile"
    @import-external-workspace="workspaceFiles.importExternalWorkspace"
    @export-workspace="triggerExportWorkspaceFromHeader"
    @next-workspace="changeWorkspace(1)"
    @previous-workspace="changeWorkspace(-1)"
    @export-workspace-by-id="triggerExportWorkspaceById"
    @export-external-workspace="activeWorkspaceId && exportExternalWorkspace(activeWorkspaceId)"
    @export-external-workspace-by-id="exportExternalWorkspace"
    @delete-workspace-by-id="promptDeleteWorkspaceById"
    @delete-workspace="
      () => {
        const activeWs = workspaces.find(
          (workspace) => workspace.id === activeWorkspaceId,
        );
        if (activeWs) promptDeleteWorkspace(activeWs);
      }
    "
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
      :initial-flow-id="activeTab?.flowId"
      :initial-request-id="activeTab?.savedRequestId"
      :has-git-repository="hasActiveGitRepository"
      :git-log-level="gitLogLevel"
      :active-git-file-path="
        activeTab?.gitFileEditor?.workspaceId === activeWorkspaceId
          ? activeTab.gitFileEditor.path
          : undefined
      "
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
      @select-env="selectEnvironment"
      @open-environment="openEnvironmentVariables"
      @open-flow="openFlow"
      @import-workspace="handleWorkspaceImport"
      @export-workspace="triggerExportWorkspaceFromHeader"
      @close-tab="closeTab"
      @update-workspace-path="updateWorkspaceProjectPath"
      @reload-workspace="reloadWorkspaceProject"
      @open-git-diff="openGitDiff"
      @open-git-history="openGitHistory"
      @open-markdown-file="openMarkdownFile"
      @open-git-file="openGitFile"
      @rename-git-file="renameGitFile"
      @repository-status="updateActiveWorkspaceGitStatus"
      @git-output="appendGitOutput"
      @git-status="showGitActionStatus"
    />

    <div
      class="center-column"
      :class="{ 'has-tabs': tabs.length > 0, 'dev-tools-open': isTerminalOpen }"
    >
      <div class="content-container" :class="{ 'has-tabs': tabs.length > 0 }">
        <TabBar
          v-if="tabs.length > 0"
          :tabs="tabs"
          :active-tab-id="activeTabId"
          :get-tab-label="getTabLabel"
          @select="activeTabId = $event"
          @close="closeTab"
          @close-other-tabs="closeTabsExcept"
          @close-tabs-left="closeTabsToLeft"
          @close-tabs-right="closeTabsToRight"
          @close-all-tabs="closeAllTabs"
          @move-tab="moveTab"
          @reorder-tabs="reorderTabs"
          @save-tab="
            (id: string) => {
              const tab = tabs.find((item) => item.id === id);
              if (tab) saveRequestToFile(tab);
            }
          "
          @save-to-collection="handleSaveTabToCollection"
          @duplicate-tab="duplicateTab"
          @add="emit('new-request')"
          @rename="({ id, name }: { id: string; name: string }) => renameTab(id, name)"
        />
        <slot />
      </div>

      <slot name="bottom-panel" />
    </div>

    <slot name="right-sidebar" />
  </div>
</template>
