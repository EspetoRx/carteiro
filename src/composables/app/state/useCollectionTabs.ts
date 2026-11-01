import type { Ref } from "vue";
import { computed, watch } from "vue";
import type { Tab } from "../../../types/app/tab";
import type { SavedRequest, Workspace } from "../../../types/workspaces/workspace";
import type { useTabs } from "../tab-bar/useTabs";

export function useCollectionTabs(
  context: Pick<ReturnType<typeof useTabs>, "tabs" | "activeTabId" | "activeTab"> & {
    workspaces: Ref<Workspace[]>;
    activeWorkspaceId: Ref<string>;
  },
) {
  const { tabs, activeTabId, activeTab, workspaces, activeWorkspaceId } = context;
  const activeWorkspace = computed(() =>
    workspaces.value.find(workspace => workspace.id === activeWorkspaceId.value),
  );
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
    () => !!activeWorkspace.value && !!activeTab.value && canAddTabToCollection(activeTab.value),
  );

  const canSaveMultipleToCollection = computed(
    () => !!activeWorkspace.value && tabs.value.some(canAddTabToCollection),
  );

  function handleSaveTabToCollection(tabId: string) {
    const tab = tabs.value.find((item) => item.id === tabId);
    if (!tab || !canAddTabToCollection(tab)) return;

    const workspace = activeWorkspace.value;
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
      pathParams: JSON.parse(JSON.stringify(tab.pathParams ?? [])),
      bodyType: tab.bodyType,
      bodyDrafts: tab.bodyDrafts
        ? JSON.parse(JSON.stringify(tab.bodyDrafts))
        : undefined,
      queryParams: JSON.parse(JSON.stringify(tab.queryParams)),
      headerParams: JSON.parse(JSON.stringify(tab.headerParams)),
      auth: JSON.parse(JSON.stringify(tab.auth)),
      preRequestScript: tab.preRequestScript,
      testScript: tab.testScript,
      postRequestScript: tab.postRequestScript,
      openApiOperation: tab.openApiOperation
        ? JSON.parse(JSON.stringify(tab.openApiOperation))
        : undefined,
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
          savedReq.pathParams = JSON.parse(JSON.stringify(newTab.pathParams ?? []));
          savedReq.bodyType = newTab.bodyType;
          savedReq.bodyDrafts = newTab.bodyDrafts
            ? JSON.parse(JSON.stringify(newTab.bodyDrafts))
            : undefined;
          savedReq.queryParams = JSON.parse(JSON.stringify(newTab.queryParams));
          savedReq.headerParams = JSON.parse(
            JSON.stringify(newTab.headerParams),
          );
          savedReq.auth = JSON.parse(JSON.stringify(newTab.auth));
          savedReq.preRequestScript = newTab.preRequestScript;
          savedReq.testScript = newTab.testScript;
          savedReq.postRequestScript = newTab.postRequestScript;
          savedReq.openApiOperation = newTab.openApiOperation
            ? JSON.parse(JSON.stringify(newTab.openApiOperation))
            : undefined;
          break;
        }
      }
    },
    { deep: true },
  );

  return {
    canSaveToCollection,
    canSaveMultipleToCollection,
    handleSaveTabToCollection,
    handleSaveMultipleTabsToCollection,
  };
}
