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

  // Trava de sincronização para evitar loops entre URL e QueryParams
  let isSyncing = false;

  // Extrai parâmetros da URL sem lançar exceção em URLs parciais ou sem protocolo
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

  // 1. Sincroniza da URL -> QueryParams (Atualização IN-PLACE)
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
          // Restaura {{ }} caso a URL contenha %7B%7B / %7D%7D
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

  // 2. Sincroniza dos QueryParams -> URL (Preservando {{...}} e espaços em branco)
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

          // Decodifica %7B%7B / %7D%7D e restaura os espaços no lugar dos '+'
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
