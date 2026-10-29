import { ref, watch, type Ref } from "vue";
import {
  createGroup, editorGroups, isEditorNode, moveEditorTab, reconcileGroups,
  type DropEdge, type EditorNode,
} from "../../../utils/app/editorGroups";
import type { Tab } from "../../../types/app/tab";

const STORAGE_KEY = "carteiro_editor_groups";

export function useEditorGroups(tabs: Ref<Tab[]>, activeTabId: Ref<string>) {
  let initial: EditorNode = createGroup();
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed: unknown = JSON.parse(stored);
      if (!isEditorNode(parsed)) throw new Error("Invalid editor group layout");
      initial = parsed;
    }
  } catch (error) {
    console.error("Unable to restore editor groups.", error);
  }
  const layout = ref<EditorNode>(initial);
  const focusedGroupId = ref(editorGroups(initial).find(group => group.tabIds.includes(activeTabId.value))?.id || editorGroups(initial)[0].id);

  watch([() => tabs.value.map(tab => tab.id), activeTabId], () => {
    layout.value = reconcileGroups(layout.value, tabs.value.map(tab => tab.id), activeTabId.value, focusedGroupId.value);
    focusedGroupId.value = editorGroups(layout.value).find(group => group.tabIds.includes(activeTabId.value))?.id || editorGroups(layout.value)[0].id;
  }, { immediate: true, flush: "sync" });

  watch(layout, value => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch (error) {
      console.error("Unable to save editor groups.", error);
    }
  }, { deep: true });

  function focusGroup(groupId: string) {
    const group = editorGroups(layout.value).find(item => item.id === groupId);
    if (!group) return;
    focusedGroupId.value = group.id;
    activeTabId.value = group.activeTabId;
  }

  function moveToGroup(tabId: string, groupId: string, edge: DropEdge = "center", beforeId?: string) {
    layout.value = moveEditorTab(layout.value, tabId, groupId, edge, beforeId);
    focusedGroupId.value = editorGroups(layout.value).find(group => group.tabIds.includes(tabId))?.id || focusedGroupId.value;
    activeTabId.value = tabId;
    const byId = new Map(tabs.value.map(tab => [tab.id, tab]));
    tabs.value = editorGroups(layout.value).flatMap(group => group.tabIds.flatMap(id => {
      const tab = byId.get(id);
      return tab ? [tab] : [];
    }));
  }

  function resizeEditorSplit(splitId: string, ratio: number) {
    const visit = (node: EditorNode) => {
      if (node.kind !== "split") return;
      if (node.id === splitId) node.ratio = Math.max(15, Math.min(85, ratio));
      else { visit(node.first); visit(node.second); }
    };
    visit(layout.value);
  }
  function selectEditorTab(tabId: string) {
    activeTabId.value = tabId;
  }
  function reorderEditorGroup(groupId: string, ids: string[]) {
    const group = editorGroups(layout.value).find(item => item.id === groupId);
    if (!group || ids.length !== group.tabIds.length || new Set(ids).size !== ids.length || ids.some(id => !group.tabIds.includes(id))) return;
    group.tabIds = [...ids];
    const byId = new Map(tabs.value.map(tab => [tab.id, tab]));
    tabs.value = editorGroups(layout.value).flatMap(item => item.tabIds.map(id => byId.get(id)!));
  }
  return { editorLayout: layout, focusedGroupId, focusGroup, moveToGroup, resizeEditorSplit, selectEditorTab, reorderEditorGroup };
}
