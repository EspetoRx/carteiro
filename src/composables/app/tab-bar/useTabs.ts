// src/composables/app/tab-bar/useTabs.ts
import { ref, computed, watch, type Ref } from "vue";
import type { Tab } from "../../../types/app/tab";
import type { ProtocolType } from "../../../types/requests/protocol";
import { useI18n } from "../../../i18n";
import { useEditorGroups } from "./useEditorGroups";
import { editorGroups as listEditorGroups } from "../../../utils/app/editorGroups";

const TABS_STORAGE_KEY = "carteiro_open_tabs";

let sharedTabs: Ref<Tab[]> | null = null;

export function isTabOpen(id: string) {
  return !!sharedTabs?.value.some((tab) => tab.id === id);
}

export function createEmptyTab(name?: string, protocol?: ProtocolType): Tab {
  return {
    id: `tab-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
    name: name || "New Request",
    method: "GET",
    url: "",
    protocol: protocol || "http",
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
    postRequestScript: "",
    testResult: null,
    postRequestResult: null,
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

    if (!Array.isArray(parsed.tabs)) {
      return null;
    }

    if (parsed.tabs.length === 0) {
      return { tabs: [], activeTabId: "" };
    }

    if (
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
      postRequestScript:
        typeof tab.postRequestScript === "string" ? tab.postRequestScript : "",
      testResult: tab.testResult ?? null,
      postRequestResult: null,
    }));

    const activeTabId =
      typeof parsed.activeTabId === "string" &&
      tabs.some((tab) => tab.id === parsed.activeTabId)
        ? parsed.activeTabId
        : tabs[0]?.id || "";

    return { tabs, activeTabId };
  } catch {
    return null;
  }
}

export function useTabs() {
  const { t } = useI18n();
  const persistedState = loadPersistedTabs();

  const tabs = ref<Tab[]>(persistedState ? persistedState.tabs : []);
  sharedTabs = tabs;
  const activeTabId = ref<string>(
    persistedState ? persistedState.activeTabId : "",
  );

  const activeTab = computed(() => {
    return tabs.value.find((t) => t.id === activeTabId.value) || null;
  });
  const editorGroups = useEditorGroups(tabs, activeTabId);

  watch(
    [tabs, activeTabId],
    ([newTabs, newActiveId]) => {
      try {
        localStorage.setItem(
          TABS_STORAGE_KEY,
          JSON.stringify({ tabs: newTabs, activeTabId: newActiveId }),
        );
      } catch {
        // Storage may be unavailable
      }
    },
    { deep: true },
  );

  function addNewTab(overrides?: Partial<Tab>) {
    if (overrides?.documentation) {
      const existingTab = tabs.value.find((tab) => tab.documentation);
      if (existingTab) {
        existingTab.documentation = { ...overrides.documentation };
        activeTabId.value = existingTab.id;
        return existingTab;
      }
    }
    // Se for uma requisição da collection já aberta, foca nela em vez de duplicar
    if (overrides?.savedRequestId) {
      const existingTab = tabs.value.find(
        (t) => t.savedRequestId === overrides.savedRequestId,
      );
      if (existingTab) {
        activeTabId.value = existingTab.id;
        return existingTab;
      }
    }

    // Se for um Flow já aberto, foca nele
    if (overrides?.flowId) {
      const existingFlowTab = tabs.value.find(
        (t) => t.flowId === overrides.flowId,
      );
      if (existingFlowTab) {
        activeTabId.value = existingFlowTab.id;
        return existingFlowTab;
      }
    }

    if (overrides?.environmentId) {
      const existingEnvironmentTab = tabs.value.find(
        (tab) => tab.environmentId === overrides.environmentId,
      );
      if (existingEnvironmentTab) {
        activeTabId.value = existingEnvironmentTab.id;
        return existingEnvironmentTab;
      }
    }

    if (overrides?.isSettings) {
      const existingSettingsTab = tabs.value.find((tab) => tab.isSettings);
      if (existingSettingsTab) {
        activeTabId.value = existingSettingsTab.id;
        return existingSettingsTab;
      }
    }

    const newTab = { ...createEmptyTab(), ...overrides };
    tabs.value.push(newTab);
    activeTabId.value = newTab.id;
    return newTab;
  }

  function closeTab(id: string) {
    const index = tabs.value.findIndex((t) => t.id === id);
    if (index === -1) return;

    const group = listEditorGroups(editorGroups.editorLayout.value).find(item => item.tabIds.includes(id));
    const groupIndex = group?.tabIds.indexOf(id) ?? -1;
    const groupNextId = group?.tabIds[groupIndex - 1] || group?.tabIds[groupIndex + 1];
    tabs.value.splice(index, 1);

    if (tabs.value.length === 0) {
      activeTabId.value = "";
      return;
    }

    if (activeTabId.value === id) {
      const nextIndex = Math.max(0, index - 1);
      activeTabId.value = groupNextId || tabs.value[nextIndex].id;
    }
  }

  function closeAllTabs() {
    tabs.value = [];
    activeTabId.value = "";
  }

  function closeTabsExcept(id: string) {
    const nextTabs = tabs.value.filter((item) => item.id === id);
    tabs.value = nextTabs;

    if (activeTabId.value !== id && nextTabs.length > 0) {
      activeTabId.value = id;
    } else if (nextTabs.length === 0) {
      activeTabId.value = "";
    }
  }

  function closeTabsToLeft(id: string) {
    const tabIndex = tabs.value.findIndex((item) => item.id === id);
    if (tabIndex <= 0) return;

    const remainingTabs = tabs.value.filter((_, index) => index >= tabIndex);
    tabs.value = remainingTabs;

    if (!tabs.value.some((t) => t.id === activeTabId.value)) {
      activeTabId.value = id;
    }
  }

  function closeTabsToRight(id: string) {
    const tabIndex = tabs.value.findIndex((item) => item.id === id);
    if (tabIndex === -1) return;

    const remainingTabs = tabs.value.filter((_, index) => index <= tabIndex);
    tabs.value = remainingTabs;

    if (!tabs.value.some((t) => t.id === activeTabId.value)) {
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
    if (tab.documentation) return t("docs.title");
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

  function renameTab(id: string, name: string) {
    const tab = tabs.value.find((t) => t.id === id);
    if (tab && !tab.documentation) tab.name = name;
  }

  function duplicateTab(id: string) {
    const tab = tabs.value.find((t) => t.id === id);
    if (!tab || tab.documentation) return;
    const duplicated: Tab = {
      ...JSON.parse(JSON.stringify(tab)),
      id: `tab-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      name: `${tab.name} (Copy)`,
    };
    const index = tabs.value.findIndex((t) => t.id === id);
    tabs.value.splice(index + 1, 0, duplicated);
    activeTabId.value = duplicated.id;
    return duplicated;
  }

  return {
    ...editorGroups,
    tabs,
    activeTabId,
    activeTab,
    addNewTab,
    closeTab,
    closeAllTabs,
    closeTabsExcept,
    closeTabsToLeft,
    closeTabsToRight,
    moveTab,
    reorderTabs,
    getTabLabel,
    renameTab,
    duplicateTab,
  };
}
