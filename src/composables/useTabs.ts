import { ref, computed, watch } from "vue";
import type { Tab } from "../types/tab";
import type { ParamItem } from "../types/http";

const TABS_STORAGE_KEY = "carteiro_open_tabs";

export function createEmptyTab(name?: string): Tab {
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
    name: name || "New Request",
    tabColor: `hsl(${Math.floor(Math.random() * 360)} 75% 60%)`,
    method: "GET",
    url: "",
    queryParams: [],
    headerParams: [],
    auth: { type: "none" },
    reqBody: "",
    response: null,
    errorMsg: null,
    loading: false,
    progress: 0,
    progressState: "idle",
    preRequestScript: "",
    testScript: "",
    testResult: null,
  };
}

function loadPersistedTabs(): { tabs: Tab[]; activeTabId: string } | null {
  try {
    const stored = localStorage.getItem(TABS_STORAGE_KEY);
    if (!stored) return null;

    const parsed = JSON.parse(stored) as {
      tabs?: unknown;
      activeTabId?: unknown;
    };

    if (
      !Array.isArray(parsed.tabs) ||
      parsed.tabs.length === 0 ||
      !parsed.tabs.every(
        (tab) =>
          tab &&
          typeof tab === "object" &&
          typeof (tab as { id?: unknown }).id === "string",
      )
    ) {
      return null;
    }

    const tabs = (parsed.tabs as Tab[]).map((tab) => ({
      ...tab,
      preRequestScript:
        typeof tab.preRequestScript === "string" ? tab.preRequestScript : "",
      testScript: typeof tab.testScript === "string" ? tab.testScript : "",
      testResult: tab.testResult ?? null,
    }));
    const activeTabId =
      typeof parsed.activeTabId === "string" &&
      tabs.some((tab) => tab.id === parsed.activeTabId)
        ? parsed.activeTabId
        : tabs[0].id;

    return { tabs, activeTabId };
  } catch {
    return null;
  }
}

export function useTabs() {
  const persistedState = loadPersistedTabs();
  const initialTab = createEmptyTab();
  const tabs = ref<Tab[]>(persistedState?.tabs || [initialTab]);
  const activeTabId = ref<string>(
    persistedState?.activeTabId || tabs.value[0].id,
  );

  const activeTab = computed(() => {
    return tabs.value.find((t) => t.id === activeTabId.value) || tabs.value[0];
  });

  // Trava de sincronização para evitar loops entre URL e QueryParams
  let isSyncing = false;

  function parseUrlParams(urlString: string): { key: string; value: string }[] {
    const qIndex = urlString.indexOf("?");
    if (qIndex === -1) return [];

    let queryString = urlString.substring(qIndex + 1);
    const hashIndex = queryString.indexOf("#");
    if (hashIndex !== -1) {
      queryString = queryString.substring(0, hashIndex);
    }

    const searchParams = new URLSearchParams(queryString);
    const entries: { key: string; value: string }[] = [];
    searchParams.forEach((value, key) => {
      entries.push({ key, value });
    });
    return entries;
  }

  // 1. Sincroniza da URL -> QueryParams
  watch(
    () => activeTab.value?.url,
    (newUrl) => {
      if (isSyncing || newUrl === undefined || !activeTab.value) return;
      isSyncing = true;

      try {
        const entries = parseUrlParams(newUrl);
        const currentParams = activeTab.value.queryParams;
        const newLen = entries.length;

        for (let i = 0; i < newLen; i++) {
          const key = entries[i].key
            .replace(/%7B%7B/gi, "{{")
            .replace(/%7D%7D/gi, "}}");
          const value = entries[i].value
            .replace(/%7B%7B/gi, "{{")
            .replace(/%7D%7D/gi, "}}");

          if (currentParams[i]) {
            if (currentParams[i].key !== key) currentParams[i].key = key;
            if (currentParams[i].value !== value)
              currentParams[i].value = value;
          } else {
            currentParams.push({
              id: `param-${Math.random().toString(36).substring(2, 9)}`,
              key,
              value,
              enabled: true,
              show: true,
              isApiKey: false,
            });
          }
        }

        if (currentParams.length > newLen) {
          currentParams.splice(newLen, currentParams.length - newLen);
        }
      } finally {
        isSyncing = false;
      }
    },
    { flush: "sync" },
  );

  // 2. Sincroniza dos QueryParams -> URL
  watch(
    () => activeTab.value?.queryParams,
    (newParams) => {
      if (isSyncing || !activeTab.value || !newParams) return;
      isSyncing = true;

      try {
        const currentUrl = activeTab.value.url || "";
        const qIndex = currentUrl.indexOf("?");
        const hashIndex = currentUrl.indexOf("#");

        const baseUrl =
          qIndex !== -1
            ? currentUrl.substring(0, qIndex)
            : hashIndex !== -1
              ? currentUrl.substring(0, hashIndex)
              : currentUrl;

        const hashPart =
          hashIndex !== -1 ? currentUrl.substring(hashIndex) : "";

        const activeQueryParams = newParams.filter(
          (p) => p.enabled && p.key.trim() !== "",
        );

        if (activeQueryParams.length === 0) {
          activeTab.value.url = `${baseUrl}${hashPart}`;
        } else {
          const searchParams = new URLSearchParams();
          activeQueryParams.forEach((p) =>
            searchParams.append(p.key.trim(), p.value),
          );

          const queryString = searchParams
            .toString()
            .replace(/\+/g, " ")
            .replace(/%7B%7B/gi, "{{")
            .replace(/%7D%7D/gi, "}}");

          activeTab.value.url = `${baseUrl}?${queryString}${hashPart}`;
        }
      } finally {
        isSyncing = false;
      }
    },
    { deep: true, flush: "sync" },
  );

  function addNewTab(partialTab?: Partial<Tab>) {
    // Se a requisição da Collection já estiver aberta em alguma aba, apenas mude o foco para ela
    if (partialTab?.savedRequestId) {
      const existingTab = tabs.value.find(
        (t) => t.savedRequestId === partialTab.savedRequestId,
      );
      if (existingTab) {
        activeTabId.value = existingTab.id;
        return;
      }
    }

    // Sempre cria uma aba nova e independente, sem sobrescrever abas existentes
    const empty = createEmptyTab();
    const baseName =
      partialTab?.name ||
      (partialTab?.url
        ? getTabLabel({ ...empty, url: partialTab.url } as Tab)
        : "New Request");
    const existingNames = new Set(tabs.value.map((tab) => tab.name));
    let uniqueName = baseName;
    let nameIndex = 2;

    while (existingNames.has(uniqueName)) {
      uniqueName = `${baseName} ${nameIndex}`;
      nameIndex += 1;
    }

    const newTab: Tab = {
      ...empty,
      ...partialTab,
      name: uniqueName,
      method: partialTab?.method || "GET",
      url: partialTab?.url || "",
      reqBody: partialTab?.reqBody || "",
      workspaceId: partialTab?.workspaceId,
      savedRequestId: partialTab?.savedRequestId,
      queryParams: partialTab?.queryParams
        ? JSON.parse(JSON.stringify(partialTab.queryParams))
        : [],
      headerParams: partialTab?.headerParams
        ? JSON.parse(JSON.stringify(partialTab.headerParams))
        : [],
      auth: partialTab?.auth
        ? JSON.parse(JSON.stringify(partialTab.auth))
        : { type: "none" },
    };

    tabs.value.push(newTab);
    activeTabId.value = newTab.id;
  }
  function closeTab(id: string, event?: Event) {
    if (event) event.stopPropagation();
    if (tabs.value.length === 1) return;

    const index = tabs.value.findIndex((t) => t.id === id);
    tabs.value = tabs.value.filter((t) => t.id !== id);

    if (activeTabId.value === id) {
      const nextTab = tabs.value[Math.max(0, index - 1)];
      activeTabId.value = nextTab.id;
    }
  }

  function renameTab(id: string, name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const tab = tabs.value.find((t) => t.id === id);
    if (tab) {
      tab.name = trimmed;
    }
  }

  function duplicateTab(id: string) {
    const tab = tabs.value.find((item) => item.id === id);
    if (!tab) return;

    const duplicatedTab: Partial<Tab> = {
      name: `${tab.name || "New Request"} Copy`,
      method: tab.method,
      url: tab.url,
      reqBody: tab.reqBody,
      queryParams: JSON.parse(JSON.stringify(tab.queryParams || [])),
      headerParams: JSON.parse(JSON.stringify(tab.headerParams || [])),
      auth: JSON.parse(JSON.stringify(tab.auth || { type: "none" })),
      preRequestScript: tab.preRequestScript,
      testScript: tab.testScript,
      testResult: null,
      savedRequestId: undefined,
    };

    addNewTab(duplicatedTab);
  }

  function closeTabsExcept(id: string) {
    const tabIndex = tabs.value.findIndex((item) => item.id === id);
    if (tabIndex === -1) return;

    const nextTabs = tabs.value.filter((item) => item.id === id);
    tabs.value = nextTabs;

    if (activeTabId.value !== id && nextTabs.length > 0) {
      activeTabId.value = id;
    }
  }

  function closeTabsToLeft(id: string) {
    const tabIndex = tabs.value.findIndex((item) => item.id === id);
    if (tabIndex <= 0) return;

    const remainingTabs = tabs.value.filter((_, index) => index >= tabIndex);
    tabs.value = remainingTabs;

    if (activeTabId.value !== id) {
      activeTabId.value = id;
    }
  }

  function closeTabsToRight(id: string) {
    const tabIndex = tabs.value.findIndex((item) => item.id === id);
    if (tabIndex === -1) return;

    const remainingTabs = tabs.value.filter((_, index) => index <= tabIndex);
    tabs.value = remainingTabs;

    if (activeTabId.value !== id) {
      activeTabId.value = id;
    }
  }

  function moveTab(id: string, targetId: string, position: "before" | "after") {
    const fromIndex = tabs.value.findIndex((item) => item.id === id);
    const targetIndex = tabs.value.findIndex((item) => item.id === targetId);

    if (fromIndex === -1 || targetIndex === -1 || fromIndex === targetIndex) {
      return;
    }

    const reorderedTabs = [...tabs.value];
    const [movedTab] = reorderedTabs.splice(fromIndex, 1);
    const nextTargetIndex = reorderedTabs.findIndex(
      (item) => item.id === targetId,
    );
    const insertIndex =
      position === "before" ? nextTargetIndex : nextTargetIndex + 1;

    reorderedTabs.splice(insertIndex, 0, movedTab);
    tabs.value = reorderedTabs;
  }

  function reorderTabs(ids: string[]) {
    if (ids.length !== tabs.value.length) return;

    const tabsById = new Map(tabs.value.map((tab) => [tab.id, tab]));
    if (ids.some((id) => !tabsById.has(id))) return;

    tabs.value = ids.map((id) => tabsById.get(id)!);
  }

  function getTabLabel(tab: Tab): string {
    if (tab.name && tab.name !== "New Request") return tab.name;
    if (!tab.url) return "New Request";
    try {
      const formattedUrl =
        tab.url.startsWith("http://") || tab.url.startsWith("https://")
          ? tab.url
          : `http://${tab.url}`;
      return new URL(formattedUrl).pathname || tab.url;
    } catch {
      return tab.url;
    }
  }

  watch(
    [tabs, activeTabId],
    ([currentTabs, currentActiveTabId]) => {
      try {
        localStorage.setItem(
          TABS_STORAGE_KEY,
          JSON.stringify({
            tabs: currentTabs,
            activeTabId: currentActiveTabId,
          }),
        );
      } catch {
        // Storage may be unavailable or full; the in-memory state remains usable.
      }
    },
    { deep: true },
  );

  return {
    tabs,
    activeTabId,
    activeTab,
    addNewTab,
    closeTab,
    renameTab,
    duplicateTab,
    closeTabsExcept,
    closeTabsToLeft,
    closeTabsToRight,
    moveTab,
    reorderTabs,
    getTabLabel,
  };
}
