import type { Ref } from "vue";
import type { Locale } from "../../i18n";
import { useI18n } from "../../i18n";
import type { useAppState } from "./useAppState";
import type { useAppTheme } from "./useAppTheme";
import type { useDeveloperTools } from "../developer-tools/useDeveloperTools";
import type { useEnvironmentActions } from "../environments/useEnvironmentActions";
import type { useFlowActions } from "../flows/useFlowActions";
import type { useGitWorkspaceIntegration } from "../git/useGitWorkspaceIntegration";
import type { useWorkspaceActions } from "../workspaces/useWorkspaceActions";
import type { useWorkspaceFileHandler } from "../workspaces/useWorkspaceFileHandler";
import type { useWorkspaceNavigation } from "../workspaces/useWorkspaceNavigation";
import { showAppAlert } from "./useAppAlerts";

type AppNativeMenuOptions = {
  appState: ReturnType<typeof useAppState>;
  appTheme: ReturnType<typeof useAppTheme>;
  developerTools: ReturnType<typeof useDeveloperTools>;
  environmentActions: ReturnType<typeof useEnvironmentActions>;
  flows: ReturnType<typeof useFlowActions>;
  git: ReturnType<typeof useGitWorkspaceIntegration>;
  workspaceActions: ReturnType<typeof useWorkspaceActions>;
  workspaceFiles: ReturnType<typeof useWorkspaceFileHandler>;
  navigation: ReturnType<typeof useWorkspaceNavigation>;
  isAboutOpen: Ref<boolean>;
  isCookieManagerOpen: Ref<boolean>;
  isPasteRequestModalOpen: Ref<boolean>;
  openCreateRequestModal: () => void;
  openExternalRequestExport: () => void;
  openExternalWorkspaceExport: (workspaceId?: string) => void;
  openExternalEnvironmentExport: (environmentId?: string) => void;
  openExternalFlowExport: (flowId: string) => void;
};

export function useAppNativeMenuActions(options: AppNativeMenuOptions) {
  const { t, setLocale } = useI18n();
  const { appState, appTheme, developerTools, environmentActions, flows } =
    options;
  const { tabs, activeTab, activeTabId } = appState;
  const { workspaces } = appState;
  const {
    isCreateWorkspaceModalOpen,
    promptDeleteWorkspace,
  } = options.workspaceActions;
  const {
    changeEnvironment,
    changeWorkspace,
    openDocumentationTab,
    openSettingsTab,
    promptDeleteWorkspaceById,
  } = options.navigation;

  const nativeMenuActions: Record<string, () => void> = {
    "native-menu:new-request": options.openCreateRequestModal,
    "native-menu:paste-request": () => {
      options.isPasteRequestModalOpen.value = true;
    },
    "native-menu:close-request": () => appState.closeTab(activeTabId.value),
    "native-menu:close-all-requests": appState.closeAllTabs,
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
        appState.duplicateTab(tab.id);
      }
    },
    "native-menu:open-request": () =>
      appState.openRequestFile(appState.openRequestFromFile, true),
    "native-menu:import-external-requests": () =>
      appState.openExternalRequestFile(appState.openRequestFromFile, true),
    "native-menu:import-openapi": appState.importOpenApiFile,
    "native-menu:export-openapi-documentation":
      appState.exportOpenApiDocumentation,
    "native-menu:import-external-workspace":
      options.workspaceFiles.importExternalWorkspace,
    "native-menu:import-external-environment":
      environmentActions.importExternalEnvironments,
    "native-menu:import-external-flow": flows.importExternalFlow,
    "native-menu:export-external-requests": options.openExternalRequestExport,
    "native-menu:export-external-workspace": () =>
      options.openExternalWorkspaceExport(),
    "native-menu:export-external-environment": () =>
      options.openExternalEnvironmentExport(),
    "native-menu:save-request": appState.handleSaveRequest,
    "native-menu:save-multiple-requests": () =>
      appState.saveMultipleRequestsToFile(tabs.value),
    "native-menu:save-to-collection": () =>
      appState.handleSaveTabToCollection(activeTabId.value),
    "native-menu:save-multiple-to-collection":
      appState.handleSaveMultipleTabsToCollection,
    "native-menu:new-workspace": () => {
      isCreateWorkspaceModalOpen.value = true;
    },
    "native-menu:clone-workspace-from-git": options.git.openGitCloneModal,
    "native-menu:import-workspace": options.workspaceFiles.importWorkspaceFromFile,
    "native-menu:next-workspace": () => changeWorkspace(1),
    "native-menu:previous-workspace": () => changeWorkspace(-1),
    "native-menu:export-workspace": options.workspaceFiles.exportActiveWorkspace,
    "native-menu:delete-workspace": () => {
      if (workspaces.value.length <= 1) {
        showAppAlert(t("workspace.lastCannotDelete"));
        return;
      }
      const activeWorkspace = workspaces.value.find(
        (workspace) => workspace.id === appState.activeWorkspaceId.value,
      );
      if (activeWorkspace) promptDeleteWorkspace(activeWorkspace);
    },
    "native-menu:about-carteiro": () => {
      options.isAboutOpen.value = true;
    },
    "native-menu:cookie-manager": () => {
      options.isCookieManagerOpen.value = true;
    },
    "native-menu:open-documentation": () => openDocumentationTab(),
    "native-menu:release-notes": () => openDocumentationTab("release-notes"),
    "native-menu:open-settings": openSettingsTab,
    "native-menu:new-environment": () => environmentActions.openModal("create"),
    "native-menu:add-variable": () =>
      environmentActions.openModal("add-variable"),
    "native-menu:import-environment": environmentActions.importEnvironmentFromFile,
    "native-menu:export-active-environment":
      environmentActions.exportActiveEnvironment,
    "native-menu:next-environment": () => changeEnvironment(1),
    "native-menu:previous-environment": () => changeEnvironment(-1),
    "native-menu:delete-active-environment":
      environmentActions.openDeleteActive,
    "native-menu:theme-dark": () => appTheme.setTheme("dark-default"),
    "native-menu:theme-light": () => appTheme.setTheme("light-default"),
    "native-menu:theme-system": () => appTheme.setTheme("system"),
    "native-menu:toggle-dev-tools": developerTools.toggleDevToolsPanel,
    "native-menu:new-flow": flows.createFlow,
    "native-menu:import-flow": flows.importFlow,
    "native-menu:clear-history": appState.clearHistory,
  };

  function onDynamicMenuAction(action: string, id: string) {
    if (action === "language") setLocale(id as Locale);
    else if (action === "export-environment") {
      environmentActions.exportEnvironmentById(id);
    } else if (action === "delete-environment") {
      environmentActions.openDeleteById(id);
    } else if (action === "export-workspace") {
      options.workspaceFiles.exportWorkspaceById(id);
    } else if (action === "delete-workspace") {
      promptDeleteWorkspaceById(id);
    } else if (action === "export-flow") {
      flows.exportFlowById(id);
    } else if (action === "export-external-workspace") {
      options.openExternalWorkspaceExport(id);
    } else if (action === "export-external-environment") {
      options.openExternalEnvironmentExport(id);
    } else if (action === "export-external-flow") {
      options.openExternalFlowExport(id);
    } else if (action === "delete-flow") {
      flows.promptDeleteFlow(id);
    } else if (action === "delete-history") {
      appState.removeHistoryItem(id);
    }
  }

  return { nativeMenuActions, onDynamicMenuAction };
}
