import type { Tab } from "../../types/app/tab";
import type { SavedRequest } from "../../types/workspaces/workspace";

export function externalRequestFromTab(tab: Tab): SavedRequest {
  return {
    id: tab.savedRequestId || tab.id,
    folderId: null,
    name: tab.name || `${tab.method} ${tab.url}`.trim(),
    method: tab.method,
    url: tab.url,
    protocol: tab.protocol || "http",
    reqBody: tab.reqBody,
    bodyType: tab.bodyType,
    bodyDrafts: tab.bodyDrafts,
    queryParams: tab.queryParams,
    headerParams: tab.headerParams,
    auth: tab.auth,
    protocolConfig: tab.protocolConfig,
  };
}
