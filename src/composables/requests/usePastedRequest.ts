import type { Ref } from "vue";
import type { ParsedRequestCode } from "../../utils/requests/requestCodeParser";
import { getEffectiveHeaders } from "../../utils/requests/codeGenerators";
import type { Tab } from "../../types/app/tab";

interface PastedRequestOptions {
  tabs: Ref<Tab[]>;
  activeWorkspaceId: Ref<string>;
  isPasteRequestModalOpen: Ref<boolean>;
  addNewTab: (overrides?: Partial<Tab>) => Tab;
  setActiveTab: (tabId: string) => void;
}

function comparableUrl(tab: {
  url: string;
  queryParams?: Array<{ key: string; value: string; enabled: boolean }>;
}) {
  try {
    const url = new URL(tab.url);
    tab.queryParams?.forEach((param) => {
      if (param.enabled && param.key.trim()) {
        url.searchParams.append(param.key.trim(), param.value || "");
      }
    });
    url.hash = "";
    url.searchParams.sort();
    return url.toString();
  } catch {
    return tab.url.trim();
  }
}

function comparableBody(body: string) {
  try {
    return JSON.stringify(JSON.parse(body));
  } catch {
    return body.trim();
  }
}

function comparableHeaders(tab: Parameters<typeof getEffectiveHeaders>[0]) {
  return Object.entries(getEffectiveHeaders(tab))
    .map(([key, value]) => [key.toLowerCase(), value.trim()] as const)
    .sort(([keyA, valueA], [keyB, valueB]) =>
      keyA === keyB ? valueA.localeCompare(valueB) : keyA.localeCompare(keyB),
    );
}

export function usePastedRequest({
  tabs,
  activeWorkspaceId,
  isPasteRequestModalOpen,
  addNewTab,
  setActiveTab,
}: PastedRequestOptions) {
  function openPastedRequest(parsed: ParsedRequestCode) {
    const { request } = parsed;
    const existingTab = tabs.value.find(
      (tab) =>
        !tab.environmentId &&
        !tab.flowId &&
        tab.method === request.method &&
        comparableUrl(tab) === comparableUrl(request) &&
        comparableBody(tab.reqBody) === comparableBody(request.reqBody) &&
        JSON.stringify(comparableHeaders(tab)) ===
          JSON.stringify(comparableHeaders(request)),
    );
    if (existingTab) {
      setActiveTab(existingTab.id);
    } else {
      addNewTab({
        name: "Pasted Request",
        workspaceId: activeWorkspaceId.value,
        method: request.method,
        url: request.url,
        reqBody: request.reqBody,
        headerParams: request.headerParams,
        queryParams: request.queryParams,
        auth: { type: "none" },
      });
    }
    isPasteRequestModalOpen.value = false;
  }

  return { openPastedRequest };
}
