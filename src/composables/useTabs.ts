import { ref, computed, watch } from "vue";
import type { Tab } from "../types/tab";
import type { ParamItem } from "../types/http";

export function createEmptyTab(name?: string): Tab {
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
    name: name || "New Request",
    method: "GET",
    url: "",
    queryParams: [],
    headerParams: [],
    auth: { type: "none" },
    reqBody: "",
    response: null,
    errorMsg: null,
    loading: false,
  };
}

export function useTabs() {
  const tabs = ref<Tab[]>([createEmptyTab()]);
  const activeTabId = ref<string>(tabs.value[0].id);

  const activeTab = computed(() => {
    return tabs.value.find((t) => t.id === activeTabId.value) || tabs.value[0];
  });

  // Flag para evitar loop infinito entre os observadores de URL e Params
  let isSyncing = false;

  // 1. Sincroniza alterações da URL -> Tabela de Query Params
  watch(
    () => activeTab.value?.url,
    (newUrl) => {
      if (isSyncing || newUrl === undefined || !activeTab.value) return;
      isSyncing = true;

      const qIndex = newUrl.indexOf("?");
      if (qIndex === -1) {
        activeTab.value.queryParams = [];
      } else {
        const queryString = newUrl.substring(qIndex + 1);
        const searchParams = new URLSearchParams(queryString);
        const parsedParams: ParamItem[] = [];

        searchParams.forEach((value, key) => {
          parsedParams.push({
            id: `param-${Math.random().toString(36).substring(2, 9)}`,
            key,
            value,
            enabled: true,
            show: true,
            isApiKey: false,
          });
        });

        activeTab.value.queryParams = parsedParams;
      }

      isSyncing = false;
    },
  );

  // 2. Sincroniza alterações da Tabela de Query Params -> URL
  watch(
    () => activeTab.value?.queryParams,
    (newParams) => {
      if (isSyncing || !activeTab.value || !newParams) return;
      isSyncing = true;

      const currentUrl = activeTab.value.url || "";
      const qIndex = currentUrl.indexOf("?");
      const baseUrl =
        qIndex !== -1 ? currentUrl.substring(0, qIndex) : currentUrl;

      const activeQueryParams = newParams.filter(
        (p) => p.enabled && p.key.trim() !== "",
      );

      if (activeQueryParams.length === 0) {
        activeTab.value.url = baseUrl;
      } else {
        const searchParams = new URLSearchParams();
        activeQueryParams.forEach((p) =>
          searchParams.append(p.key.trim(), p.value),
        );
        activeTab.value.url = `${baseUrl}?${searchParams.toString()}`;
      }

      isSyncing = false;
    },
    { deep: true },
  );

  function addNewTab(partialTab?: Partial<Tab>) {
    const newTab: Tab = {
      ...createEmptyTab(),
      ...partialTab,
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

  return {
    tabs,
    activeTabId,
    activeTab,
    addNewTab,
    closeTab,
    getTabLabel,
  };
}
