import { onMounted, onUnmounted, reactive, ref } from "vue";
import type { GitRepository } from "./useGitRepository";
import { useGitActionDialog } from "./useGitActionDialog";
import { useGitActionOptions } from "./useGitActionOptions";
import { useGitBranchActions } from "./useGitBranchActions";
import { useGitRemoteActions } from "./useGitRemoteActions";
import { useGitStashTagActions } from "./useGitStashTagActions";

export function useGitActions(repository: GitRepository) {
  const isActionsMenuOpen = ref(false);
  const dialog = useGitActionDialog(repository, isActionsMenuOpen);
  const options = useGitActionOptions(repository);
  function closeMenusOnOutsidePointer(event: PointerEvent) {
    if (event.target instanceof Element && !event.target.closest(".git-actions-menu")) isActionsMenuOpen.value = false;
  }
  function handleGitMenuEscape(event: KeyboardEvent) {
    if (event.key !== "Escape") return;
    if (dialog.gitActionDialog) dialog.closeGitActionDialog();
    else isActionsMenuOpen.value = false;
  }
  onMounted(() => {
    document.addEventListener("pointerdown", closeMenusOnOutsidePointer);
    document.addEventListener("keydown", handleGitMenuEscape);
  });
  onUnmounted(() => {
    document.removeEventListener("pointerdown", closeMenusOnOutsidePointer);
    document.removeEventListener("keydown", handleGitMenuEscape);
  });

  return reactive({
  isActionsMenuOpen, dialog,
  ...useGitBranchActions(repository, dialog, options),
  ...useGitRemoteActions(repository, dialog, options),
  ...useGitStashTagActions(repository, dialog, options),
});
}

export type GitActions = ReturnType<typeof useGitActions>;
