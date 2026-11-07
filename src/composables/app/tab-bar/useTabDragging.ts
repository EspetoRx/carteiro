import { onBeforeUnmount, ref, watch } from "vue";
import type { Tab } from "../../../types/app/tab";
import type { TabBarProps, TabBarEmits } from "../../../types/app/tabBar";
import { dropEdge, type DropEdge } from "../../../utils/app/editorGroups";

export const draggedEditorTab = ref<string | null>(null);
export const editorDragTarget = ref<{ groupId: string; edge: DropEdge; beforeId?: string; inBar: boolean } | null>(null);

export function useTabDragging(props: TabBarProps, emit: TabBarEmits) {
  const draggableTabs = ref<Tab[]>([...props.tabs]);
  const isDragging = ref(false);
  watch(() => props.tabs.map(tab => tab.id).join("\0"), () => { draggableTabs.value = [...props.tabs]; });

  function trackPointer(event: MouseEvent | TouchEvent) {
    const pointer = "touches" in event ? event.touches[0] : event;
    if (!pointer) return;
    const element = document.elementsFromPoint(pointer.clientX, pointer.clientY)
      .find(item => !item.closest(".sortable-fallback"));
    const group = element?.closest<HTMLElement>("[data-editor-group]");
    const content = group?.querySelector(".editor-group-content");
    if (!group || !content) { editorDragTarget.value = null; return; }
    const inBar = !!element?.closest(".tabs-shell");
    const rect = content.getBoundingClientRect();
    editorDragTarget.value = {
      groupId: group.dataset.editorGroup!,
      edge: inBar ? "center" : dropEdge(pointer.clientX - rect.left, pointer.clientY - rect.top, rect.width, rect.height),
      beforeId: inBar ? element?.closest<HTMLElement>("[data-tab-id]")?.dataset.tabId : undefined,
      inBar,
    };
  }
  function cleanup() {
    document.removeEventListener("mousemove", trackPointer);
    document.removeEventListener("pointermove", trackPointer);
    document.removeEventListener("touchmove", trackPointer);
    document.body.classList.remove("tabs-dragging");
    draggedEditorTab.value = null;
    editorDragTarget.value = null;
    isDragging.value = false;
  }
  function handleDragStart(event: { item: HTMLElement }) {
    isDragging.value = true;
    draggedEditorTab.value = event.item.dataset.tabId || null;
    document.body.classList.add("tabs-dragging");
    document.addEventListener("mousemove", trackPointer);
    document.addEventListener("pointermove", trackPointer, { passive: true });
    document.addEventListener("touchmove", trackPointer, { passive: true });
  }
  function handleDragEnd() {
    const target = editorDragTarget.value;
    if (props.groupId && target && draggedEditorTab.value) {
      // Sortable still owns in-strip sorting; cross-group/content drops move the original tab.
      if (target.groupId !== props.groupId || !target.inBar) {
        const tabId = draggedEditorTab.value;
        // Keep the source mounted through mouseup/click so fallback dragging can finish.
        requestAnimationFrame(() => emit("drop-group-tab", tabId, target.groupId, target.edge, target.beforeId));
      } else {
        emit("reorder-tabs", draggableTabs.value.map(tab => tab.id));
      }
    } else emit("reorder-tabs", draggableTabs.value.map(tab => tab.id));
    cleanup();
  }
  onBeforeUnmount(() => { if (isDragging.value) cleanup(); });
  return { draggableTabs, isDragging, handleDragStart, handleDragEnd };
}
