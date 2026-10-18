import { onBeforeUnmount, ref, watch } from "vue";
import type { TabBarProps, TabBarEmits } from "../../../types/app/tabBar";
import type { Tab } from "../../../types/app/tab";

export function useTabDragging(props: TabBarProps, emit: TabBarEmits) {
  const draggableTabs = ref<Tab[]>([...props.tabs]);
  const isDragging = ref(false);

  watch(
    () => props.tabs.map(tab => tab.id).join("\u0000"),
    () => {
      draggableTabs.value = [...props.tabs];
    },
  );

  function handleDragStart() {
    isDragging.value = true;
    document.body.classList.add("tabs-dragging");
  }

  function handleDragEnd() {
    isDragging.value = false;
    document.body.classList.remove("tabs-dragging");
    emit("reorder-tabs", draggableTabs.value.map(tab => tab.id));
  }

  onBeforeUnmount(() => document.body.classList.remove("tabs-dragging"));

  return { draggableTabs, isDragging, handleDragStart, handleDragEnd };
}
