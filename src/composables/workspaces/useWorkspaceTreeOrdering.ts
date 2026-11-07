import { computed, type ComputedRef } from "vue";
import type {
  Folder,
  SavedRequest,
  Workspace,
} from "../../types/workspaces/workspace";

export type WorkspaceTreeEntry =
  | { kind: "folder"; folder: Folder }
  | { kind: "request"; request: SavedRequest };

export type WorkspaceTreeDragEndEvent = {
  item: HTMLElement;
  from: HTMLElement;
  to: HTMLElement;
  oldIndex?: number;
  newIndex?: number;
};

export function useWorkspaceTreeOrdering(
  currentWorkspace: ComputedRef<Workspace | null | undefined>,
) {
  function getOrderedSiblingEntries(parentId: string | null) {
    const workspace = currentWorkspace.value;
    if (!workspace) return [] as WorkspaceTreeEntry[];

    const folders = workspace.folders.filter(
      (folder) => folder.parentId === parentId,
    );
    const requests = workspace.requests.filter(
      (request) => request.folderId === parentId,
    );

    return [
      ...folders.map((folder) => ({ kind: "folder" as const, folder })),
      ...requests.map((request) => ({ kind: "request" as const, request })),
    ].sort((left, right) => {
      const leftOrder =
        left.kind === "folder" ? left.folder.order : left.request.order;
      const rightOrder =
        right.kind === "folder" ? right.folder.order : right.request.order;
      return (
        (leftOrder ?? Number.MAX_SAFE_INTEGER) -
        (rightOrder ?? Number.MAX_SAFE_INTEGER)
      );
    });
  }

  function entryId(entry: WorkspaceTreeEntry) {
    return entry.kind === "folder" ? entry.folder.id : entry.request.id;
  }

  function applyOrder(entries: WorkspaceTreeEntry[]) {
    entries.forEach((entry, index) => {
      if (entry.kind === "folder") entry.folder.order = index;
      else entry.request.order = index;
    });
  }

  function refreshWorkspaceLists(workspace: Workspace) {
    workspace.folders = [...workspace.folders];
    workspace.requests = [...workspace.requests];
  }

  function handleReorderRequest(payload: {
    requestId: string;
    targetId: string;
    position: "before" | "after";
    parentId: string | null;
  }) {
    const workspace = currentWorkspace.value;
    if (!workspace) return;

    const siblingEntries = getOrderedSiblingEntries(payload.parentId);
    const sourceIndex = siblingEntries.findIndex(
      (entry) => entryId(entry) === payload.requestId,
    );
    if (sourceIndex < 0) return;

    const [movedEntry] = siblingEntries.splice(sourceIndex, 1);
    const targetIndex = siblingEntries.findIndex(
      (entry) => entryId(entry) === payload.targetId,
    );
    if (targetIndex < 0) return;

    siblingEntries.splice(
      payload.position === "before" ? targetIndex : targetIndex + 1,
      0,
      movedEntry,
    );
    applyOrder(siblingEntries);
    refreshWorkspaceLists(workspace);
  }

  function isDescendantFolder(folderId: string, possibleParentId: string) {
    let currentParentId = possibleParentId;
    const visited = new Set<string>();

    while (currentParentId && !visited.has(currentParentId)) {
      if (currentParentId === folderId) return true;
      visited.add(currentParentId);
      currentParentId =
        currentWorkspace.value?.folders.find(
          (folder) => folder.id === currentParentId,
        )?.parentId ?? "";
    }

    return false;
  }

  function handleDragEnd(event: WorkspaceTreeDragEndEvent) {
    const { item, from, to, oldIndex, newIndex } = event;
    if (oldIndex == null || newIndex == null) return;

    if (item.parentNode) item.parentNode.removeChild(item);
    from.insertBefore(item, from.children[oldIndex] ?? null);

    const workspace = currentWorkspace.value;
    if (!workspace || (from === to && oldIndex === newIndex)) return;

    const kind = item.dataset.entryKind;
    const id = item.dataset.entryId;
    if (!id) return;
    const fromParent = from.dataset.parentId || null;
    const toParent = to.dataset.parentId || null;

    let moved: WorkspaceTreeEntry | undefined;
    if (kind === "folder") {
      if (toParent && (toParent === id || isDescendantFolder(id, toParent))) {
        return;
      }
      const folder = workspace.folders.find((item) => item.id === id);
      if (folder) moved = { kind: "folder", folder };
    } else {
      const request = workspace.requests.find((item) => item.id === id);
      if (request) moved = { kind: "request", request };
    }
    if (!moved) return;

    if (moved.kind === "folder") moved.folder.parentId = toParent;
    else moved.request.folderId = toParent;

    const destination = getOrderedSiblingEntries(toParent).filter(
      (entry) => entryId(entry) !== id,
    );
    destination.splice(Math.min(newIndex, destination.length), 0, moved);
    applyOrder(destination);

    if (fromParent !== toParent) {
      applyOrder(getOrderedSiblingEntries(fromParent));
    }

    refreshWorkspaceLists(workspace);
  }

  function moveRequestToFolder(requestId: string, folderId: string | null) {
    const workspace = currentWorkspace.value;
    if (!workspace) return;

    const request = workspace.requests.find((item) => item.id === requestId);
    if (!request) return;

    const remainingRequests = workspace.requests.filter(
      (item) => item.id !== requestId,
    );
    request.folderId = folderId;

    const requestsInDestination = remainingRequests.filter(
      (item) => item.folderId === folderId,
    );
    const otherRequests = remainingRequests.filter(
      (item) => item.folderId !== folderId,
    );

    workspace.requests = [...otherRequests, ...requestsInDestination, request];
  }

  return {
    rootEntries: computed(() => getOrderedSiblingEntries(null)),
    entryId,
    getOrderedSiblingEntries,
    handleDragEnd,
    handleReorderRequest,
    moveRequestToFolder,
  };
}
