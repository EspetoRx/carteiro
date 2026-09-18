<!-- src/components/sidebar/WorkspacesPanel.vue -->
<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from "vue";
import { listen } from "@tauri-apps/api/event";
import type { Workspace, SavedRequest, Folder } from "../../types/sidebar";
import type { HttpMethod } from "../../types/http";
import type { Tab } from "../../types/tab";
import WorkspaceFolder from "./workspaces/WorkspaceFolder.vue";
import WorkspaceItem from "./workspaces/WorkspaceItem.vue";
import WorkspaceModals from "./workspaces/WorkspaceModals.vue";
import WorkspaceDeleteModal from "./../modals/WorkspaceDeleteModal.vue";
import AlertModal from "./../modals/AlertModal.vue";
import { useWorkspaceActions } from "../../composables/useWorkspaceActions";
import { VueDraggableNext as Draggable } from "vue-draggable-next";

type SiblingEntry =
  | { kind: "folder"; folder: Folder }
  | { kind: "request"; request: SavedRequest };

type DragChange = {
  added?: { element: SiblingEntry; newIndex: number };
  moved?: { element: SiblingEntry; newIndex: number };
};

const props = defineProps<{
  workspaces: Workspace[];
  activeWorkspaceId: string;
  tabs: Tab[];
  initialRequestId?: string;
  activeRequestId?: string;
  openRequestIds?: string[];
}>();

const emit = defineEmits<{
  (e: "select-workspace", id: string): void;
  (e: "create-workspace"): void;
  (e: "delete-workspace", id: string): void;
  (e: "import-workspace", workspace: Workspace): void;
  (e: "export-workspace"): void;
  (
    e: "create-folder",
    payload: { workspaceId: string; parentId: string | null; name: string },
  ): void;
  (
    e: "delete-folder",
    payload: { workspaceId: string; folderId: string },
  ): void;
  (
    e: "create-request",
    payload: {
      workspaceId: string;
      folderId: string | null;
      name: string;
      method: HttpMethod;
    },
  ): void;
  (e: "open-request", req: SavedRequest): void;
  (
    e: "delete-request",
    payload: { workspaceId: string; requestId: string },
  ): void;
  (
    e: "move-request-to-folder",
    payload: { requestId: string; folderId: string | null },
  ): void;
}>();

const {
  showNewRequestInput,
  newRequestName,
  newRequestMethod,
  showNewFolderInput,
  newFolderName,
  folderToDelete,
  requestToDelete,
  workspaceToDelete,
  promptDeleteWorkspace,
  confirmDeleteWorkspace,
  cancelDeleteWorkspace,
  handleCreateRootFolder,
  handleCreateSubfolder,
  confirmCreateFolder,
  cancelCreateFolder,
  handleCreateRootRequest,
  handleCreateFolderRequest,
  confirmCreateRootRequest,
  cancelCreateRootRequest,
  promptDeleteFolder,
  confirmDeleteFolder,
  cancelDeleteFolder,
  promptDeleteRequest,
  confirmDeleteRequest,
  cancelDeleteRequest,
} = useWorkspaceActions(emit, () => props.activeWorkspaceId);

let unlistenMenu: (() => void) | null = null;

const isAlertModalOpen = ref(false);
const alertMessage = ref("");

const selectedRequestId = ref<string | null>(props.initialRequestId || null);

onMounted(async () => {
  unlistenMenu = await listen<string>("native-menu", (event) => {
    if (event.payload === "native-menu:delete-workspace") {
      const activeWs = currentWorkspace.value;
      if (activeWs) {
        if (props.workspaces.length <= 1) {
          alertMessage.value =
            "You must have at least one workspace. The last workspace cannot be deleted.";
          isAlertModalOpen.value = true;
          return;
        }
        promptDeleteWorkspace(activeWs);
      }
    }
  });
});

onUnmounted(() => {
  if (unlistenMenu) {
    unlistenMenu();
  }
});

watch(
  () => [props.activeWorkspaceId, props.initialRequestId],
  ([, newRequestId]) => {
    selectedRequestId.value = newRequestId || null;
  },
);

const openRequestIds = computed(() => {
  return props.tabs
    .map((t) => t.savedRequestId)
    .filter((id): id is string => Boolean(id));
});

const currentWorkspace = computed(() => {
  if (!props.workspaces || props.workspaces.length === 0) return null;
  return (
    props.workspaces.find((w) => w.id === props.activeWorkspaceId) ||
    props.workspaces[0]
  );
});

const workspace = computed(() => currentWorkspace.value);

const expandedFolderIds = computed(() => {
  const ws = currentWorkspace.value;
  const targetId = props.activeRequestId || props.initialRequestId;
  if (!ws || !targetId) return [];

  const targetReq = ws.requests.find((r) => r.id === targetId);
  if (!targetReq || !targetReq.folderId) return [];

  const folderIds: string[] = [];
  let currentParentId: string | null | undefined = targetReq.folderId;

  while (currentParentId) {
    folderIds.push(currentParentId);
    const folder = ws.folders.find((f) => f.id === currentParentId);
    currentParentId = folder ? folder.parentId : null;
  }

  return folderIds;
});

function getOrderedSiblingEntries(parentId: string | null) {
  const ws = currentWorkspace.value;
  if (!ws) {
    return [] as SiblingEntry[];
  }

  const folders = ws.folders.filter((folder) => folder.parentId === parentId);
  const requests = ws.requests.filter(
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

const rootEntries = ref<SiblingEntry[]>([]);
const copiedRequest = ref<SavedRequest | null>(null);

function copyRequest(request: SavedRequest) {
  copiedRequest.value = JSON.parse(JSON.stringify(request));
}

function pasteRequest(folderId: string | null) {
  const ws = currentWorkspace.value;
  const source = copiedRequest.value;
  if (!ws || !source) return;

  const existingNames = new Set(ws.requests.map((request) => request.name));
  const baseName = source.name || "Request";
  let name = `${baseName} Copy`;
  let suffix = 2;
  while (existingNames.has(name)) {
    name = `${baseName} Copy ${suffix}`;
    suffix += 1;
  }

  const pastedRequest: SavedRequest = {
    ...JSON.parse(JSON.stringify(source)),
    id: `req-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
    name,
    folderId,
    order: getOrderedSiblingEntries(folderId).length,
  };
  ws.requests = [...ws.requests, pastedRequest];
}

watch(
  () => {
    const ws = currentWorkspace.value;
    if (!ws) return "";
    return JSON.stringify({
      f: ws.folders.map((f) => ({ id: f.id, p: f.parentId, o: f.order })),
      r: ws.requests.map((r) => ({ id: r.id, f: r.folderId, o: r.order })),
    });
  },
  () => {
    rootEntries.value = getOrderedSiblingEntries(null);
  },
  { immediate: true, deep: true },
);

function handleReorderSiblings(payload: {
  parentId: string | null;
  entries: SiblingEntry[];
  movedEntry?: SiblingEntry;
}) {
  if (payload.movedEntry) {
    moveEntryToParent(payload.movedEntry, payload.parentId, payload.entries);
    return;
  }
  writeOrderedSiblingEntries(payload.parentId, payload.entries);
}

function handleRootDragEnd() {
  writeOrderedSiblingEntries(null, rootEntries.value);
}

function handleRootChange(change: DragChange) {
  if (!change.added) return;
  moveEntryToParent(change.added.element, null, rootEntries.value);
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

function moveEntryToParent(
  entry: SiblingEntry,
  targetParentId: string | null,
  destinationEntries: SiblingEntry[],
) {
  const ws = currentWorkspace.value;
  if (!ws) return;

  const entryId = entry.kind === "folder" ? entry.folder.id : entry.request.id;
  const sourceParentId =
    entry.kind === "folder"
      ? (entry.folder.parentId ?? null)
      : entry.request.folderId;

  if (
    entry.kind === "folder" &&
    targetParentId &&
    isDescendantFolder(entryId, targetParentId)
  ) {
    return;
  }

  if (entry.kind === "folder") {
    const targetFolder = ws.folders.find((f) => f.id === entryId);
    if (targetFolder) {
      targetFolder.parentId = targetParentId;
    }
  } else {
    const targetReq = ws.requests.find((r) => r.id === entryId);
    if (targetReq) {
      targetReq.folderId = targetParentId;
    }
  }

  writeOrderedSiblingEntries(targetParentId, destinationEntries);
  if (sourceParentId !== targetParentId) {
    writeOrderedSiblingEntries(
      sourceParentId,
      getOrderedSiblingEntries(sourceParentId),
    );
  }
}

function writeOrderedSiblingEntries(
  parentId: string | null,
  entries: SiblingEntry[],
) {
  const ws = currentWorkspace.value;
  if (!ws) return;

  const remainingFolders = ws.folders.filter(
    (folder) => folder.parentId !== parentId,
  );
  const remainingRequests = ws.requests.filter(
    (request) => request.folderId !== parentId,
  );

  entries.forEach((entry, index) => {
    if (entry.kind === "folder") {
      const f = ws.folders.find((item) => item.id === entry.folder.id);
      if (f) f.order = index;
    } else {
      const r = ws.requests.find((item) => item.id === entry.request.id);
      if (r) r.order = index;
    }
  });

  const orderedFolders = entries
    .filter(
      (entry): entry is { kind: "folder"; folder: Folder } =>
        entry.kind === "folder",
    )
    .map((entry) => ws.folders.find((f) => f.id === entry.folder.id)!)
    .filter(Boolean);

  const orderedRequests = entries
    .filter(
      (entry): entry is { kind: "request"; request: SavedRequest } =>
        entry.kind === "request",
    )
    .map((entry) => ws.requests.find((r) => r.id === entry.request.id)!)
    .filter(Boolean);

  ws.folders = [...remainingFolders, ...orderedFolders];
  ws.requests = [...remainingRequests, ...orderedRequests];
}

function moveRequestToFolder(requestId: string, folderId: string | null) {
  const ws = currentWorkspace.value;
  if (!ws) return;

  const request = ws.requests.find((item) => item.id === requestId);
  if (!request) return;

  const remainingRequests = ws.requests.filter((item) => item.id !== requestId);
  request.folderId = folderId;

  const requestsInDestination = remainingRequests.filter(
    (item) => item.folderId === folderId,
  );
  const otherRequests = remainingRequests.filter(
    (item) => item.folderId !== folderId,
  );

  ws.requests = [...otherRequests, ...requestsInDestination, request];
}

function handleReorderRequest(payload: {
  requestId: string;
  targetId: string;
  position: "before" | "after";
  parentId: string | null;
}) {
  const ws = currentWorkspace.value;
  if (!ws) return;

  const siblingRequests = ws.requests.filter(
    (request) => request.folderId === payload.parentId,
  );
  const sourceIndex = siblingRequests.findIndex(
    (request) => request.id === payload.requestId,
  );
  const targetIndex = siblingRequests.findIndex(
    (request) => request.id === payload.targetId,
  );

  if (sourceIndex < 0 || targetIndex < 0) return;

  const [movedRequest] = siblingRequests.splice(sourceIndex, 1);
  const insertAt =
    payload.position === "before" ? targetIndex : targetIndex + 1;
  siblingRequests.splice(insertAt, 0, movedRequest);

  const remainingRequests = ws.requests.filter(
    (request) => request.folderId !== payload.parentId,
  );
  ws.requests = [...remainingRequests, ...siblingRequests];
}
</script>

<template>
  <div class="workspaces-panel">
    <div class="workspace-actions-bar">
      <span class="panel-title">Collection</span>
      <div class="action-buttons">
        <button
          class="action-btn"
          title="New root folder"
          @click="handleCreateRootFolder"
        >
          📁+
        </button>
        <button
          class="action-btn"
          title="New root request"
          @click="handleCreateRootRequest"
        >
          📄+
        </button>
        <button
          v-if="copiedRequest"
          class="action-btn"
          title="Paste request in root"
          @click="pasteRequest(null)"
        >
          📋
        </button>
      </div>
    </div>

    <WorkspaceModals
      :folder-to-delete="folderToDelete"
      :request-to-delete="requestToDelete"
      :show-new-request-input="showNewRequestInput"
      :show-new-folder-input="showNewFolderInput"
      v-model:new-request-method="newRequestMethod"
      v-model:new-request-name="newRequestName"
      v-model:new-folder-name="newFolderName"
      @confirm-delete-folder="confirmDeleteFolder"
      @cancel-delete-folder="cancelDeleteFolder"
      @confirm-delete-request="confirmDeleteRequest"
      @cancel-delete-request="cancelDeleteRequest"
      @confirm-create-request="confirmCreateRootRequest"
      @cancel-create-request="cancelCreateRootRequest"
      @confirm-create-folder="confirmCreateFolder"
      @cancel-create-folder="cancelCreateFolder"
    />

    <WorkspaceDeleteModal
      :is-open="Boolean(workspaceToDelete)"
      :workspace="workspaceToDelete"
      @close="cancelDeleteWorkspace"
      @confirm="confirmDeleteWorkspace"
    />

    <AlertModal
      :is-open="isAlertModalOpen"
      title="Cannot Delete Workspace"
      :message="alertMessage"
      @close="isAlertModalOpen = false"
    />

    <div class="workspace-tree" v-if="currentWorkspace">
      <Draggable
        v-model="rootEntries"
        class="draggable-list"
        item-key="id"
        :animation="150"
        ghost-class="tree-item--ghost"
        chosen-class="tree-item--chosen"
        drag-class="tree-item--dragging"
        :fallback-on-body="true"
        :force-fallback="true"
        :fallback-tolerance="3"
        :group="{ name: 'workspace-collection', pull: true, put: true }"
        @change="handleRootChange"
        @end="handleRootDragEnd"
      >
        <template
          v-for="entry in rootEntries"
          :key="entry.kind === 'folder' ? entry.folder.id : entry.request.id"
        >
          <div v-if="entry.kind === 'folder'" class="tree-item-wrapper">
            <WorkspaceFolder
              :folder="entry.folder"
              :workspace="currentWorkspace"
              :open-request-ids="openRequestIds"
              :parent-id="null"
              :active-request-id="
                selectedRequestId || activeRequestId || initialRequestId
              "
              :expanded-folder-ids="expandedFolderIds"
              @create-folder="handleCreateSubfolder($event)"
              @delete-folder="
                promptDeleteFolder({ id: $event.folderId, name: $event.name })
              "
              @create-request="handleCreateFolderRequest($event)"
              @open-request="emit('open-request', $event)"
              @delete-request="
                promptDeleteRequest({ id: $event.requestId, name: $event.name })
              "
              @move-request-to-folder="
                moveRequestToFolder($event.requestId, $event.folderId)
              "
              @reorder-request="handleReorderRequest"
              @reorder-siblings="handleReorderSiblings"
              :can-paste-request="Boolean(copiedRequest)"
              @copy-request="copyRequest"
              @paste-request="pasteRequest"
            />
          </div>

          <div v-else class="tree-item-wrapper">
            <WorkspaceItem
              :request="entry.request"
              :workspace="currentWorkspace"
              :is-root="true"
              :parent-id="null"
              :active-request-id="
                selectedRequestId || activeRequestId || initialRequestId
              "
              :request-index="
                getOrderedSiblingEntries(null).findIndex(
                  (item) =>
                    (item.kind === 'folder'
                      ? item.folder.id
                      : item.request.id) === entry.request.id,
                )
              "
              :request-count="getOrderedSiblingEntries(null).length"
              :is-open="openRequestIds.includes(entry.request.id)"
              @open-request="emit('open-request', $event)"
              @delete-request="
                promptDeleteRequest({ id: $event.requestId, name: $event.name })
              "
              @move-request-to-folder="
                moveRequestToFolder($event.requestId, $event.folderId)
              "
              @reorder-request="handleReorderRequest"
              :can-paste-request="Boolean(copiedRequest)"
              @copy-request="copyRequest"
              @paste-request="pasteRequest"
            />
          </div>
        </template>
      </Draggable>
    </div>
  </div>
</template>

<style scoped>
@import "./../../styles/sidebar/workspaces/workspaces-panel.css";
</style>
