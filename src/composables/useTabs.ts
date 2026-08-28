import { ref, computed } from "vue";
import type { Tab } from "../types/tab";

export function useTabs() {
  function createTab(initialData?: Partial<Tab>): Tab {
    return {
      id: Date.now().toString() + Math.random().toString(36).substring(2, 5),
      name: initialData?.name || "Nova Requisição",
      method: initialData?.method || "GET",
      url:
        initialData?.url ??
        "https://jsonplaceholder.typicode.com/todos/1?limit=5",
      queryParams: initialData?.queryParams || [],
      headerParams: initialData?.headerParams || [
        {
          id: "1",
          enabled: true,
          key: "Content-Type",
          value: "application/json",
          show: true,
          isApiKey: false,
        },
      ],
      auth: initialData?.auth || {
        type: "none",
        bearerToken: "",
        basicUsername: "",
        basicPassword: "",
        apiKeyKey: "",
        apiKeyValue: "",
        apiKeyAddTo: "header",
        oauth2Token: "",
      },
      reqBody: initialData?.reqBody ?? '{\n  "title": "teste"\n}',
      response: null,
      loading: false,
      errorMsg: null,
    };
  }

  const tabs = ref<Tab[]>([createTab()]);
  const activeTabId = ref<string>(tabs.value[0].id);

  const activeTab = computed({
    get: () =>
      tabs.value.find((t) => t.id === activeTabId.value) || tabs.value[0],
    set: (val) => {
      const idx = tabs.value.findIndex((t) => t.id === activeTabId.value);
      if (idx !== -1) tabs.value[idx] = val;
    },
  });

  function addNewTab(data?: Partial<Tab>) {
    const newTab = createTab(data);
    tabs.value.push(newTab);
    activeTabId.value = newTab.id;
  }

  function closeTab(tabId: string, event?: Event) {
    event?.stopPropagation();

    if (tabs.value.length === 1) {
      tabs.value = [createTab()];
      activeTabId.value = tabs.value[0].id;
      return;
    }

    const index = tabs.value.findIndex((t) => t.id === tabId);
    tabs.value = tabs.value.filter((t) => t.id !== tabId);

    if (activeTabId.value === tabId) {
      const nextTab = tabs.value[Math.max(0, index - 1)];
      activeTabId.value = nextTab.id;
    }
  }

  function getTabLabel(tab: Tab): string {
    if (tab.name && tab.name !== "Nova Requisição") return tab.name;
    if (!tab.url) return "Sem URL";
    try {
      const formattedUrl =
        tab.url.startsWith("http://") || tab.url.startsWith("https://")
          ? tab.url
          : `http://${tab.url}`;
      const parsed = new URL(formattedUrl);
      return parsed.pathname !== "/" ? parsed.pathname : parsed.hostname;
    } catch {
      return tab.url.slice(0, 15) || "Requisição";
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
