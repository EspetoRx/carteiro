import { computed, ref, watch, type ComputedRef } from "vue";
import type { Workspace } from "../../types/workspaces/workspace";

export function useWorkspaceFolderExpansion(options: {
  currentWorkspace: ComputedRef<Workspace | null | undefined>;
  activeRequestId: () => string | undefined;
  initialRequestId: () => string | undefined;
}) {
  const manualExpandedFolderIds = ref<string[]>([]);

  watch(
    () => [options.activeRequestId(), options.initialRequestId()],
    () => {
      const workspace = options.currentWorkspace.value;
      const targetId = options.activeRequestId() || options.initialRequestId();
      if (!workspace || !targetId) return;

      const targetRequest = workspace.requests.find(
        (request) => request.id === targetId,
      );
      if (!targetRequest?.folderId) return;

      let parentId: string | null | undefined = targetRequest.folderId;
      while (parentId) {
        if (!manualExpandedFolderIds.value.includes(parentId)) {
          manualExpandedFolderIds.value.push(parentId);
        }
        const folder = workspace.folders.find((item) => item.id === parentId);
        parentId = folder ? folder.parentId : null;
      }
    },
    { immediate: true },
  );

  const expandedFolderIds = computed(() => manualExpandedFolderIds.value);

  function handleToggleExpand(payload: string | { folderId: string } | null) {
    if (!payload) return;

    const id =
      typeof payload === "object" && "folderId" in payload
        ? payload.folderId
        : payload;
    const index = manualExpandedFolderIds.value.indexOf(id);
    if (index > -1) {
      manualExpandedFolderIds.value.splice(index, 1);
    } else {
      manualExpandedFolderIds.value.push(id);
    }
  }

  return { expandedFolderIds, handleToggleExpand };
}
