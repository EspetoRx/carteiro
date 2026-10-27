import { nextTick, ref, watch, type Ref } from "vue";
import type { Tab } from "../../../types/app/tab";
import { isRenameProtected } from "../../../utils/app/tab-bar/tabPresentation";

export function useTabRenaming(
  props: { tab: Tab; getTabLabel: (tab: Tab) => string },
  editingTabId: Ref<string | null>,
  rename: (payload: { id: string; name: string }) => void,
) {
  const editingTitle = ref("");
  const titleInputRef = ref<HTMLInputElement | null>(null);

  watch(
    () => editingTabId.value === props.tab.id,
    editing => {
      if (!editing) return;
      editingTitle.value = props.getTabLabel(props.tab);
      nextTick(() => {
        titleInputRef.value?.focus();
        titleInputRef.value?.select();
      });
    },
  );

  function startEditing() {
    if (!isRenameProtected(props.tab)) editingTabId.value = props.tab.id;
  }

  function cancelEditing() {
    editingTabId.value = null;
  }

  function saveTitle() {
    if (editingTabId.value !== props.tab.id) return;
    const name = editingTitle.value.trim();
    if (name && !isRenameProtected(props.tab)) rename({ id: props.tab.id, name });
    cancelEditing();
  }

  return { editingTitle, titleInputRef, startEditing, saveTitle, cancelEditing };
}
