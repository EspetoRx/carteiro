<!-- src/components/sidebar/WorkspacesPanel.vue -->
<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from "vue";
import { listen } from "@tauri-apps/api/event";
import type { Workspace, SavedRequest, Folder } from "../../types/sidebar";
import type { HttpMethod } from "../../types/http";
import type { Tab } from "../../types/tab";
import WorkspaceSelector from "./workspaces/WorkspaceSelector.vue";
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
  added?: { element: SiblingEntry };
};

const props = defineProps<{
  workspaces: Workspace[];
  activeWorkspaceId: string;
  tabs: Tab[];
  initialRequestId?: string;
}>();

const emit = defineEmits<{
  (e: "select-workspace", id: string): void;
  (e: "create-workspace"): void;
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

// 1. Defina a ref de controle do modal de aviso no seu script
const isAlertModalOpen = ref(false);
const alertMessage = ref("");

onMounted(async () => {
  unlistenMenu = await listen<string>("native-menu", (event) => {
    if (event.payload === "native-menu:delete-workspace") {
      const activeWs = currentWorkspace.value;
      if (activeWs) {
        if (props.workspaces.length <= 1) {
          alertMessage.value =
            "You must have at least one workspace. The last workspace cannot be deleted.";
          isAlertModalOpen.value = true;
          //alert("You must have at least one workspace.");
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
const expandedFolderIds = computed(() => {
  const workspace = currentWorkspace.value;
  const targetId = props.initialRequestId;
  if (!workspace || !targetId) return [];

  const targetReq = workspace.requests.find((r) => r.id === targetId);
  if (!targetReq || !targetReq.folderId) return [];

  const folderIds: string[] = [];
  let currentParentId: string | null | undefined = targetReq.folderId;

  while (currentParentId) {
    folderIds.push(currentParentId);
    const folder = workspace.folders.find((f) => f.id === currentParentId);
    currentParentId = folder ? folder.parentId : null;
  }

  return folderIds;
});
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
  const workspace = currentWorkspace.value;
  const source = copiedRequest.value;
  if (!workspace || !source) return;

  const existingNames = new Set(
    workspace.requests.map((request) => request.name),
  );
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
  workspace.requests = [...workspace.requests, pastedRequest];
}

watch(
  () =>
    getOrderedSiblingEntries(null)
      .map(
        (entry) =>
          `${entry.kind}:${entry.kind === "folder" ? entry.folder.id : entry.request.id}`,
      )
      .join("|"),
  () => {
    rootEntries.value = getOrderedSiblingEntries(null);
  },
  { immediate: true },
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
  const workspace = currentWorkspace.value;
  if (!workspace) return;

  const sourceParentId =
    entry.kind === "folder"
      ? (entry.folder.parentId ?? null)
      : entry.request.folderId;

  if (
    entry.kind === "folder" &&
    targetParentId &&
    isDescendantFolder(entry.folder.id, targetParentId)
  ) {
    return;
  }

  if (sourceParentId === targetParentId) {
    writeOrderedSiblingEntries(targetParentId, destinationEntries);
    return;
  }

  if (entry.kind === "folder") {
    entry.folder.parentId = targetParentId;
  } else {
    entry.request.folderId = targetParentId;
  }

  writeOrderedSiblingEntries(targetParentId, destinationEntries);
  writeOrderedSiblingEntries(
    sourceParentId,
    getOrderedSiblingEntries(sourceParentId),
  );
}

function writeOrderedSiblingEntries(
  parentId: string | null,
  entries: SiblingEntry[],
) {
  const workspace = currentWorkspace.value;
  if (!workspace) return;

  const remainingFolders = workspace.folders.filter(
    (folder) => folder.parentId !== parentId,
  );
  const remainingRequests = workspace.requests.filter(
    (request) => request.folderId !== parentId,
  );

  entries.forEach((entry, index) => {
    if (entry.kind === "folder") {
      entry.folder.order = index;
    } else {
      entry.request.order = index;
    }
  });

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

function handleReorderRequest(payload: {
  requestId: string;
  targetId: string;
  position: "before" | "after";
  parentId: string | null;
}) {
  const workspace = currentWorkspace.value;
  if (!workspace) return;

  const siblingRequests = workspace.requests.filter(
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

  const remainingRequests = workspace.requests.filter(
    (request) => request.folderId !== payload.parentId,
  );
  workspace.requests = [...remainingRequests, ...siblingRequests];
}

const selectedRequestId = ref<string | null>(props.initialRequestId || null);

watch(
  () => [props.activeWorkspaceId, props.initialRequestId],
  ([, newRequestId]) => {
    selectedRequestId.value = newRequestId || null;
  },
);
</script>

<template>
  <div class="workspaces-panel">
    <WorkspaceSelector
      :workspaces="workspaces"
      :active-workspace-id="activeWorkspaceId"
      @select-workspace="emit('select-workspace', $event)"
      @create-workspace="emit('create-workspace')"
      @delete-workspace="
        (id) => {
          const ws = workspaces.find((w) => w.id === id);
          if (ws) promptDeleteWorkspace(ws);
        }
      "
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

    <!-- No template do WorkspacesPanel.vue -->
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
              :active-request-id="initialRequestId"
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
              :active-request-id="initialRequestId"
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
