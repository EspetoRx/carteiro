/* src/composables/useAppState.ts */
import { computed, ref, watch } from "vue";

import { useTabs } from "./useTabs";
import { useHttpSender } from "./useHttpSender";
import { useFileOperations } from "./useFileOperations";
import { useHistory } from "./useHistory";
import { useWorkspaces } from "./useWorkspaces";

import type { HttpMethod } from "../types/http";
import type {
  LeftSidebarTab,
  HistoryItem,
  SavedRequest,
} from "../types/sidebar";
import type { Tab } from "../types/tab";

// Adicione o import no topo de useAppState.ts
import { useFlowRunner } from "./useFlowRunner";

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

  function openFlow(flowId: string) {
    const workspace = workspaces.value.find(
      (item) => item.id === activeWorkspaceId.value,
    );
    const flow = workspace?.flows?.find((item) => item.id === flowId);
    if (!flow) return;

    const existingTab = tabs.value.find(
      (tab) =>
        tab.flowId === flow.id && tab.workspaceId === activeWorkspaceId.value,
    );
    if (existingTab) {
      activeTabId.value = existingTab.id;
      return;
    }

    addNewTab({
      name: flow.name,
      workspaceId: activeWorkspaceId.value,
      flowId: flow.id,
    });
  }

  function canAddTabToCollection(tab: Tab) {
    return !(
      tab.savedRequestId ||
      tab.flowId ||
      tab.isSettings ||
      tab.documentation ||
      tab.gitDiff ||
      tab.markdownEditor ||
      tab.gitFileEditor ||
      tab.gitHistory ||
      tab.gitFileHistory
    );
  }

  const canSaveToCollection = computed(
    () => !!activeTab.value && canAddTabToCollection(activeTab.value),
  );
  const canSaveMultipleToCollection = computed(
    () => tabs.value.some(canAddTabToCollection),
  );

  function handleSaveTabToCollection(tabId: string) {
    const tab = tabs.value.find((item) => item.id === tabId);
    if (!tab || !canAddTabToCollection(tab)) return;

    const workspace =
      workspaces.value.find((ws) => ws.id === activeWorkspaceId.value) ||
      workspaces.value[0];
    if (!workspace) return;

    const newSavedRequest: SavedRequest = {
      id: `req-${crypto.randomUUID()}`,
      folderId: null,
      name: tab.name || "New Request",
      method: tab.method,
      protocol: tab.protocol,
      protocolConfig: tab.protocolConfig
        ? JSON.parse(JSON.stringify(tab.protocolConfig))
        : undefined,
      url: tab.url,
      reqBody: tab.reqBody,
      queryParams: JSON.parse(JSON.stringify(tab.queryParams)),
      headerParams: JSON.parse(JSON.stringify(tab.headerParams)),
      auth: JSON.parse(JSON.stringify(tab.auth)),
      preRequestScript: tab.preRequestScript,
      testScript: tab.testScript,
      postRequestScript: tab.postRequestScript,
    };

    workspace.requests = [...workspace.requests, newSavedRequest];
    tab.savedRequestId = newSavedRequest.id;
    tab.workspaceId = workspace.id;
    tab.name = newSavedRequest.name;
  }

  function handleSaveMultipleTabsToCollection() {
    tabs.value.filter(canAddTabToCollection).forEach((tab) => {
      handleSaveTabToCollection(tab.id);
    });
  }

  watch(
    activeWorkspaceId,
    (newWorkspaceId) => {
      const newWorkspace = workspaces.value.find(
        (workspace) => workspace.id === newWorkspaceId,
      );
      const tabsToKeep = tabs.value.filter((tab) => {
        if (tab.workspaceId) return tab.workspaceId === newWorkspaceId;
        // Abas sem workspaceId mas ligadas a uma requisição salva de outro workspace
        if (tab.savedRequestId) {
          return !!newWorkspace?.requests.some(
            (request) => request.id === tab.savedRequestId,
          );
        }
        return true;
      });

      tabs.value = tabsToKeep;

      if (tabsToKeep.length === 0) {
        activeTabId.value = "";
        return;
      }

      if (!tabsToKeep.some((tab) => tab.id === activeTabId.value)) {
        activeTabId.value = tabsToKeep[tabsToKeep.length - 1].id;
      }
    },
    { flush: "sync" },
  );

  const { clearHistory, removeHistoryItem } = useHistory();
  const { history, handleSend, runPostRequestScript } = useHttpSender();
  const {
    saveRequestToFile,
    saveMultipleRequestsToFile,
    openRequestFile,
  } = useFileOperations({
    removeTabsFromMemory: (tabIds) => tabIds.forEach(closeTab),
  });

  const isSidebarOpen = ref(false);
  const isLeftSidebarOpen = ref(true);
  const leftSidebarTab = ref<LeftSidebarTab>("workspaces");
  watch(
    activeTab,
    (newTab) => {
      if (!newTab || !newTab.savedRequestId) return;

      for (const ws of workspaces.value) {
        const savedReq = ws.requests.find(
          (r) => r.id === newTab.savedRequestId,
        );
        if (savedReq) {
          savedReq.name = newTab.name;
          savedReq.method = newTab.method;
          savedReq.url = newTab.url;
          if (newTab.protocol) {
            savedReq.protocol = newTab.protocol;
          }
          if (newTab.protocolConfig) {
            savedReq.protocolConfig = JSON.parse(
              JSON.stringify(newTab.protocolConfig),
            );
          }
          savedReq.reqBody = newTab.reqBody;
          savedReq.queryParams = JSON.parse(JSON.stringify(newTab.queryParams));
          savedReq.headerParams = JSON.parse(
            JSON.stringify(newTab.headerParams),
          );
          savedReq.auth = JSON.parse(JSON.stringify(newTab.auth));
          savedReq.preRequestScript = newTab.preRequestScript;
          savedReq.testScript = newTab.testScript;
          savedReq.postRequestScript = newTab.postRequestScript;
          break;
        }
      }
    },
    { deep: true },
  );

  function onSelectHistory(item: HistoryItem) {
    const activeWorkspace = workspaces.value.find(
      (workspace) => workspace.id === activeWorkspaceId.value,
    );
    const workspaceRequest = activeWorkspace?.requests.find((request) => {
      if (request.method !== item.method || (request.url || "") !== item.url) {
        return false;
      }

      if ((request.reqBody || "") !== (item.reqBody || "")) return false;

      const sameQueryParams =
        JSON.stringify(request.queryParams || []) ===
        JSON.stringify(item.queryParams || []);
      if (!sameQueryParams) return false;

      const sameHeaderParams =
        JSON.stringify(request.headerParams || []) ===
        JSON.stringify(item.headerParams || []);
      if (!sameHeaderParams) return false;

      return (
        JSON.stringify(request.auth || { type: "none" }) ===
        JSON.stringify(item.auth || { type: "none" })
      );
    });

    if (workspaceRequest) {
      onOpenSavedRequest(workspaceRequest);
      return;
    }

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
      auth: item.auth
        ? JSON.parse(JSON.stringify(item.auth))
        : { type: "none" },
    });
  }

  function openRequestFromFile(data: Partial<Tab>) {
    const activeWorkspace = workspaces.value.find(
      (workspace) => workspace.id === activeWorkspaceId.value,
    );
    const workspaceRequest = activeWorkspace?.requests.find((request) => {
      if (request.method !== data.method || request.url !== data.url) {
        return false;
      }

      if ((request.reqBody || "") !== (data.reqBody || "")) return false;
      if (
        (request.preRequestScript || "") !== (data.preRequestScript || "") ||
        (request.testScript || "") !== (data.testScript || "") ||
        (request.postRequestScript || "") !==
          (data.postRequestScript || "")
      ) {
        return false;
      }
      if (
        JSON.stringify(request.queryParams || []) !==
        JSON.stringify(data.queryParams || [])
      ) {
        return false;
      }
      if (
        JSON.stringify(request.headerParams || []) !==
        JSON.stringify(data.headerParams || [])
      ) {
        return false;
      }

      return (
        JSON.stringify(request.auth || { type: "none" }) ===
        JSON.stringify(data.auth || { type: "none" })
      );
    });

    if (workspaceRequest) {
      return onOpenSavedRequest(workspaceRequest);
    }

    const openedTab = addNewTab(data);
    return tabs.value.find((tab) => tab.id === openedTab.id) || openedTab;
  }

  function onOpenSavedRequest(req: SavedRequest) {
    const openedTab = addNewTab({
      name: req.name,
      method: req.method as HttpMethod,
      url: req.url || "",
      protocol: req.protocol || "http",
      protocolConfig: req.protocolConfig
        ? JSON.parse(JSON.stringify(req.protocolConfig))
        : undefined,
      reqBody: req.reqBody || "",
      workspaceId: activeWorkspaceId.value,
      savedRequestId: req.id,
      queryParams: req.queryParams
        ? JSON.parse(JSON.stringify(req.queryParams))
        : [],
      headerParams: req.headerParams
        ? JSON.parse(JSON.stringify(req.headerParams))
        : [],
      auth: req.auth ? JSON.parse(JSON.stringify(req.auth)) : { type: "none" },
      preRequestScript: req.preRequestScript || "",
      testScript: req.testScript || "",
      postRequestScript: req.postRequestScript || "",
    });
    return tabs.value.find((tab) => tab.id === openedTab.id) || openedTab;
  }

  function closeAllTabs() {
    [...tabs.value].forEach((tab) => closeTab(tab.id));
  }

  function handleSaveRequest() {
    if (!activeTab.value || activeTab.value.documentation) return;
    saveRequestToFile(activeTab.value, "preserve");
  }

  return {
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
    handleSaveMultipleTabsToCollection,
    canSaveToCollection,
    canSaveMultipleToCollection,
    clearHistory,
    removeHistoryItem,
    history,
    handleSend,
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
    // Adicione estas propriedades para atualizar a status bar:
    activeRun,
    isFlowRunning,
    runFlow,
    pauseOrResume,
    stop,
  };
}
