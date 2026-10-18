import { computed, ref, reactive, onMounted, onBeforeUnmount } from "vue";
import type { Tab } from "../../../types/app/tab";
import type { TabBarProps, TabBarEmits } from "../../../types/app/tabBar";
import { isRenameProtected } from "../../../utils/app/tab-bar/tabPresentation";

export function useTabContextMenu(
  props: TabBarProps,
  emit: TabBarEmits,
  startEditing: (id: string) => void,
) {
  const contextMenu = ref<{ tabId: string | null; x: number; y: number }>({
    tabId: null,
    x: 0,
    y: 0,
  });
  const showMoveTabMenu = ref(false);
  const showBeforeMenu = ref(false);
  const showAfterMenu = ref(false);

  const currentContextTab = computed(() => {
    return props.tabs.find((tab) => tab.id === contextMenu.value.tabId) || null;
  });

  const otherTabs = computed(() => {
    if (!contextMenu.value.tabId) return [];
    return props.tabs.filter((tab) => tab.id !== contextMenu.value.tabId);
  });

  const hasTabsToLeft = computed(() => {
    if (!currentContextTab.value) return false;
    const index = props.tabs.findIndex(
      (tab) => tab.id === currentContextTab.value?.id,
    );
    return index > 0;
  });

  const hasTabsToRight = computed(() => {
    if (!currentContextTab.value) return false;
    const index = props.tabs.findIndex(
      (tab) => tab.id === currentContextTab.value?.id,
    );
    return index >= 0 && index < props.tabs.length - 1;
  });

  const hasCloseableTabs = computed(() => props.tabs.length > 1);

  function openContextMenu(tab: Tab, event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();

    emit("select", tab.id);
    contextMenu.value = {
      tabId: tab.id,
      x: event.clientX,
      y: event.clientY,
    };
    showMoveTabMenu.value = false;
    showBeforeMenu.value = false;
    showAfterMenu.value = false;
  }

  function closeContextMenu() {
    contextMenu.value.tabId = null;
    showMoveTabMenu.value = false;
    showBeforeMenu.value = false;
    showAfterMenu.value = false;
  }

  function toggleMoveTabMenu() {
    if (!contextMenu.value.tabId) return;
    showMoveTabMenu.value = !showMoveTabMenu.value;
    if (!showMoveTabMenu.value) {
      showBeforeMenu.value = false;
      showAfterMenu.value = false;
    }
  }

  function toggleBeforeMenu() {
    showBeforeMenu.value = !showBeforeMenu.value;
    if (showBeforeMenu.value) showAfterMenu.value = false;
  }

  function toggleAfterMenu() {
    showAfterMenu.value = !showAfterMenu.value;
    if (showAfterMenu.value) showBeforeMenu.value = false;
  }

  function handleSaveTab() {
    if (!contextMenu.value.tabId) return;
    emit("save-tab", contextMenu.value.tabId);
    closeContextMenu();
  }

  function handleSaveToCollection() {
    if (!contextMenu.value.tabId) return;
    emit("save-to-collection", contextMenu.value.tabId);
    closeContextMenu();
  }

  function handleDuplicateTab() {
    if (!contextMenu.value.tabId) return;
    emit("duplicate-tab", contextMenu.value.tabId);
    closeContextMenu();
  }

  function handleRenameTab() {
    const tab = currentContextTab.value;
    if (!tab || isRenameProtected(tab)) return;
    closeContextMenu();
    startEditing(tab.id);
  }

  function handleCloseOtherTabs() {
    if (!contextMenu.value.tabId) return;
    emit("close-other-tabs", contextMenu.value.tabId);
    closeContextMenu();
  }

  function handleCloseTabsLeft() {
    if (!contextMenu.value.tabId) return;
    emit("close-tabs-left", contextMenu.value.tabId);
    closeContextMenu();
  }

  function handleCloseTabsRight() {
    if (!contextMenu.value.tabId) return;
    emit("close-tabs-right", contextMenu.value.tabId);
    closeContextMenu();
  }

  function handleCloseTab() {
    if (!contextMenu.value.tabId) return;
    emit("close", contextMenu.value.tabId, new Event("context-menu-close"));
    closeContextMenu();
  }

  function handleCloseAllTabs() {
    emit("close-all-tabs");
    closeContextMenu();
  }

  function handleMoveTab(targetId: string, position: "before" | "after") {
    if (!contextMenu.value.tabId) return;
    emit("move-tab", contextMenu.value.tabId, targetId, position);
    closeContextMenu();
  }
  onMounted(() => {
    document.addEventListener("click", closeContextMenu);
    document.addEventListener("contextmenu", closeContextMenu, true);
  });
  onBeforeUnmount(() => {
    document.removeEventListener("click", closeContextMenu);
    document.removeEventListener("contextmenu", closeContextMenu, true);
  });

  return reactive({
    contextMenu,
    currentContextTab,
    otherTabs,
    hasTabsToLeft,
    hasTabsToRight,
    hasCloseableTabs,
    showMoveTabMenu,
    showBeforeMenu,
    showAfterMenu,
    openContextMenu,
    closeContextMenu,
    toggleMoveTabMenu,
    toggleBeforeMenu,
    toggleAfterMenu,
    handleSaveTab,
    handleSaveToCollection,
    handleDuplicateTab,
    handleRenameTab,
    handleCloseOtherTabs,
    handleCloseTabsLeft,
    handleCloseTabsRight,
    handleCloseTab,
    handleCloseAllTabs,
    handleMoveTab,
  });
}

export type TabContextMenuController = ReturnType<typeof useTabContextMenu>;
