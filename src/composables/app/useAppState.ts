import { ref } from "vue";

import { useFileOperations } from "../files/useFileOperations";
import { useOpenApiFiles } from "../files/useOpenApiFiles";
import { useHistory } from "../history/useHistory";
import { useHttpSender } from "../requests/useHttpSender";
import { useWorkspaces } from "../workspaces/useWorkspaces";
import { useTabs } from "./tab-bar/useTabs";
import {
  unregisterFileSession,
  unregisterFileSessionsByOwner,
} from "../files/useFileSessions";

import type { LeftSidebarTab } from "../../types/app/sidebar";

import { useFlowRunner } from "../flows/useFlowRunner";
import { useCollectionTabs } from "./state/useCollectionTabs";
import { useRequestTabNavigation } from "./state/useRequestTabNavigation";

export function useAppState() {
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
    editorLayout,
    focusedGroupId,
    focusGroup,
    moveToGroup,
    resizeEditorSplit,
    selectEditorTab,
    reorderEditorGroup,
  } = useTabs();

  const {
    activeRun,
    isRunning: isFlowRunning,
    runFlow,
    pauseOrResume,
    stop,
  } = useFlowRunner();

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
  const navigation = useRequestTabNavigation({
    tabs,
    activeTabId,
    addNewTab,
    workspaces,
    activeWorkspaceId,
  });
  const collection = useCollectionTabs({
    tabs,
    activeTabId,
    activeTab,
    workspaces,
    activeWorkspaceId,
  });

  const { clearHistory, removeHistoryItem, redactHistoryCredentials } =
    useHistory();
  const { history, handleSend, handleCancel, runPostRequestScript } =
    useHttpSender();

  function removeWorkspaceFromMemory(workspaceId: string) {
    const workspace = workspaces.value.find((item) => item.id === workspaceId);
    if (!workspace) return false;
    tabs.value
      .filter((tab) => tab.workspaceId === workspaceId)
      .forEach((tab) => closeTab(tab.id));
    workspace.flows?.forEach((flow) => unregisterFileSessionsByOwner(flow.id));
    unregisterFileSession(`workspace:${workspaceId}`);
    unregisterFileSession(`openapi:${workspaceId}`);
    workspaces.value = workspaces.value.filter(
      (item) => item.id !== workspaceId,
    );
    if (!workspaces.value.length) {
      workspaces.value = [
        {
          id: `default-ws-${Date.now()}`,
          name: "Default Workspace",
          folders: [],
          requests: [],
          environments: [],
          activeEnvId: null,
          flows: [],
        },
      ];
    }
    if (activeWorkspaceId.value === workspaceId) activeWorkspaceId.value = "";
    return true;
  }
  const {
    saveRequestToFile,
    saveMultipleRequestsToFile,
    openRequestFile,
    openExternalRequestFile,
  } = useFileOperations({
    removeTabsFromMemory: (tabIds) => tabIds.forEach(closeTab),
  });
  const { importOpenApiFile, exportOpenApiDocumentation } = useOpenApiFiles({
    workspaces,
    tabs,
    activeWorkspaceId,
    removeWorkspaceFromMemory,
  });

  const isSidebarOpen = ref(false);
  const isLeftSidebarOpen = ref(true);
  const leftSidebarTab = ref<LeftSidebarTab>("workspaces");

  function closeAllTabs() {
    [...tabs.value].forEach((tab) => closeTab(tab.id));
  }

  function handleSaveRequest() {
    if (!activeTab.value || activeTab.value.documentation) return;
    saveRequestToFile(activeTab.value, "preserve");
  }

  return {
    editorLayout,
    focusedGroupId,
    focusGroup,
    moveToGroup,
    resizeEditorSplit,
    selectEditorTab,
    reorderEditorGroup,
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
    ...navigation,
    ...collection,
    clearHistory,
    removeHistoryItem,
    redactHistoryCredentials,
    history,
    handleSend,
    handleCancel,
    runPostRequestScript,
    saveRequestToFile,
    saveMultipleRequestsToFile,
    openRequestFile,
    openExternalRequestFile,
    importOpenApiFile,
    exportOpenApiDocumentation,
    isSidebarOpen,
    isLeftSidebarOpen,
    leftSidebarTab,
    closeAllTabs,
    handleSaveRequest,
    activeRun,
    isFlowRunning,
    runFlow,
    pauseOrResume,
    stop,
  };
}
