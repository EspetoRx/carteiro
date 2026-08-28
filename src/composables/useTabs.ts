import { ref, computed } from "vue";
import type { Tab } from "../types/tab";

export function createEmptyTab(name?: string): Tab {
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
    name: name || "Nova Requisição",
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
    if (tab.name && tab.name !== "Nova Requisição") return tab.name;
    if (!tab.url) return "Nova Requisição";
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
