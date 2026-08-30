<script setup lang="ts">
import { computed } from "vue";
import type { Workspace, SavedRequest, Folder } from "../../types/sidebar";
import type { HttpMethod } from "../../types/http";
import type { Tab } from "../../types/tab";
import WorkspaceSelector from "./workspaces/WorkspaceSelector.vue";
import WorkspaceFolder from "./workspaces/WorkspaceFolder.vue";
import WorkspaceItem from "./workspaces/WorkspaceItem.vue";
import WorkspaceModals from "./workspaces/WorkspaceModals.vue";
import { useWorkspaceActions } from "../../composables/useWorkspaceActions";

const props = defineProps<{
  workspaces: Workspace[];
  activeWorkspaceId: string;
  tabs: Tab[];
}>();

const emit = defineEmits<{
  (e: "select-workspace", id: string): void;
  (e: "create-workspace", name: string): void;
  (e: "delete-workspace", id: string): void;
  (e: "import-workspace", workspace: Workspace): void;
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

const rootFolders = computed(() =>
  currentWorkspace.value
    ? currentWorkspace.value.folders.filter((f) => !f.parentId)
    : [],
);
const rootRequests = computed(() =>
  currentWorkspace.value
    ? currentWorkspace.value.requests.filter((r) => !r.folderId)
    : [],
);

function getOrderedSiblingEntries(parentId: string | null) {
  const workspace = currentWorkspace.value;
  if (!workspace) {
    return [] as Array<
      | { kind: "folder"; folder: Folder }
      | { kind: "request"; request: SavedRequest }
    >;
  }

  const folders = workspace.folders.filter(
    (folder) => folder.parentId === parentId,
  );
  const requests = workspace.requests.filter(
    (request) => request.folderId === parentId,
  );

  return [
    ...folders.map((folder) => ({ kind: "folder" as const, folder })),
    ...requests.map((request) => ({ kind: "request" as const, request })),
  ];
}

function writeOrderedSiblingEntries(
  parentId: string | null,
  entries: Array<
    | { kind: "folder"; folder: Folder }
    | { kind: "request"; request: SavedRequest }
  >,
) {
  const workspace = currentWorkspace.value;
  if (!workspace) return;

  const remainingFolders = workspace.folders.filter(
    (folder) => folder.parentId !== parentId,
  );
  const remainingRequests = workspace.requests.filter(
    (request) => request.folderId !== parentId,
  );

  const orderedFolders = entries
    .filter(
      (entry): entry is { kind: "folder"; folder: Folder } =>
        entry.kind === "folder",
    )
    .map((entry) => entry.folder);

  const orderedRequests = entries
    .filter(
      (entry): entry is { kind: "request"; request: SavedRequest } =>
        entry.kind === "request",
    )
    .map((entry) => entry.request);

  workspace.folders = [...remainingFolders, ...orderedFolders];
  workspace.requests = [...remainingRequests, ...orderedRequests];
}

function moveEntry(
  entryId: string,
  parentId: string | null,
  direction: -1 | 1,
) {
  const entries = getOrderedSiblingEntries(parentId);
  const sourceIndex = entries.findIndex((entry) =>
    entry.kind === "folder"
      ? entry.folder.id === entryId
      : entry.request.id === entryId,
  );
  const targetIndex = sourceIndex + direction;

  if (sourceIndex < 0 || targetIndex < 0 || targetIndex >= entries.length) {
    return;
  }

  const [movedEntry] = entries.splice(sourceIndex, 1);
  entries.splice(targetIndex, 0, movedEntry);
  writeOrderedSiblingEntries(parentId, entries);
}

function moveEntryToEdge(
  entryId: string,
  parentId: string | null,
  edge: "top" | "bottom",
) {
  const entries = getOrderedSiblingEntries(parentId);
  const sourceIndex = entries.findIndex((entry) =>
    entry.kind === "folder"
      ? entry.folder.id === entryId
      : entry.request.id === entryId,
  );

  if (sourceIndex < 0 || entries.length <= 1) return;

  const [movedEntry] = entries.splice(sourceIndex, 1);
  const reordered =
    edge === "top" ? [movedEntry, ...entries] : [...entries, movedEntry];

  writeOrderedSiblingEntries(parentId, reordered);
}

function moveRequestToFolder(requestId: string, folderId: string | null) {
  const workspace = currentWorkspace.value;
  if (!workspace) return;

  const request = workspace.requests.find((item) => item.id === requestId);
  if (!request) return;

  if (request.folderId === folderId) return;

  request.folderId = folderId;
  workspace.requests = [
    ...workspace.requests.filter((item) => item.id !== requestId),
    request,
  ];
}
</script>

<template>
  <div class="workspaces-panel">
    <WorkspaceSelector
      :workspaces="workspaces"
      :active-workspace-id="activeWorkspaceId"
      @select-workspace="emit('select-workspace', $event)"
      @create-workspace="emit('create-workspace', $event)"
      @delete-workspace="emit('delete-workspace', $event)"
      @import-workspace="emit('import-workspace', $event)"
    />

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
          ⚡+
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

    <div class="workspace-tree" v-if="currentWorkspace">
      <div class="draggable-list">
        <template
          v-for="entry in getOrderedSiblingEntries(null)"
          :key="entry.kind === 'folder' ? entry.folder.id : entry.request.id"
        >
          <div v-if="entry.kind === 'folder'" class="tree-item-wrapper">
            <WorkspaceFolder
              :folder="entry.folder"
              :workspace="currentWorkspace"
              :open-request-ids="openRequestIds"
              :parent-id="null"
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
              @move-request-up="
                moveEntry($event.requestId, $event.parentId, -1)
              "
              @move-request-down="
                moveEntry($event.requestId, $event.parentId, 1)
              "
              @move-request-top="
                moveEntryToEdge($event.requestId, $event.parentId, 'top')
              "
              @move-request-bottom="
                moveEntryToEdge($event.requestId, $event.parentId, 'bottom')
              "
            />
          </div>

          <div v-else class="tree-item-wrapper">
            <WorkspaceItem
              :request="entry.request"
              :workspace="currentWorkspace"
              :is-root="true"
              :parent-id="null"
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
              @move-request-up="
                moveEntry($event.requestId, $event.parentId, -1)
              "
              @move-request-down="
                moveEntry($event.requestId, $event.parentId, 1)
              "
              @move-request-top="
                moveEntryToEdge($event.requestId, $event.parentId, 'top')
              "
              @move-request-bottom="
                moveEntryToEdge($event.requestId, $event.parentId, 'bottom')
              "
            />
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
@import "./../../styles/sidebar/workspaces/workspaces-panel.css";
</style>
