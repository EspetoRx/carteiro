import type { Ref } from "vue";
import type { Tab } from "../../../types/app/tab";
import type { HistoryItem } from "../../../types/history/history";
import {
  toParamItems,
  type HttpMethod,
} from "../../../types/requests/http";
import type { SavedRequest, Workspace } from "../../../types/workspaces/workspace";
import type { useTabs } from "../tab-bar/useTabs";

export function useRequestTabNavigation(
  context: Pick<ReturnType<typeof useTabs>, "tabs" | "activeTabId" | "addNewTab"> & {
    workspaces: Ref<Workspace[]>;
    activeWorkspaceId: Ref<string>;
  },
) {
  const { tabs, activeTabId, addNewTab, workspaces, activeWorkspaceId } = context;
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
      const samePathParams =
        JSON.stringify(request.pathParams || []) ===
        JSON.stringify(item.pathParams || []);
      if (!samePathParams) return false;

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
      pathParams: toParamItems(item.pathParams),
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
      pathParams: toParamItems(req.pathParams),
      bodyType: req.bodyType,
      bodyDrafts: req.bodyDrafts
        ? JSON.parse(JSON.stringify(req.bodyDrafts))
        : undefined,
      workspaceId: activeWorkspaceId.value,
      savedRequestId: req.id,
      queryParams: toParamItems(req.queryParams),
      headerParams: toParamItems(req.headerParams),
      auth: req.auth ? JSON.parse(JSON.stringify(req.auth)) : { type: "none" },
      preRequestScript: req.preRequestScript || "",
      testScript: req.testScript || "",
      postRequestScript: req.postRequestScript || "",
      openApiOperation: req.openApiOperation
        ? JSON.parse(JSON.stringify(req.openApiOperation))
        : undefined,
    });
    return tabs.value.find((tab) => tab.id === openedTab.id) || openedTab;
  }

  return { openFlow, onSelectHistory, openRequestFromFile, onOpenSavedRequest };
}
