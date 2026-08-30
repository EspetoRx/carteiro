<script setup lang="ts">
import { computed, ref } from "vue";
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

type DragPayload = {
  type: "folder" | "request";
  id: string;
  parentId: string | null;
};

type DropIndicator = {
  type: "folder" | "request";
  parentId: string | null;
  targetId: string | null;
  position: "before" | "after";
};

const dragState = ref<DragPayload | null>(null);
const dropIndicator = ref<DropIndicator | null>(null);

function handleDragStart(payload: DragPayload) {
  dragState.value = payload;
  dropIndicator.value = null;
}

function handleDragOver(payload: {
  type: "folder" | "request";
  id: string | null;
  parentId: string | null;
  position: "before" | "after";
}) {
  if (!dragState.value) return;
  if (dragState.value.id === payload.id) return;

  dropIndicator.value = {
    type: payload.type,
    parentId: payload.parentId,
    targetId: payload.id,
    position: payload.position,
  };
}

function handleDropOnTarget(payload: {
  type: "folder" | "request";
  id: string | null;
  parentId: string | null;
  position: "before" | "after";
}) {
  if (!dragState.value) return;

  const workspace = currentWorkspace.value;
  if (!workspace) return;

  const targetParentId = payload.parentId ?? null;
  const targetId = payload.id ?? null;

  if (dragState.value.type === "folder") {
    const source = workspace.folders.find(
      (folder) => folder.id === dragState.value!.id,
    );
    if (!source) return;
    if (targetId === source.id) return;
    if (targetParentId === source.id) return;

    const withoutSource = workspace.folders.filter(
      (folder) => folder.id !== source.id,
    );

    let insertIndex = withoutSource.length;
    if (targetId) {
      const targetIndex = withoutSource.findIndex(
        (folder) =>
          folder.id === targetId && folder.parentId === targetParentId,
      );
      if (targetIndex >= 0) {
        insertIndex = targetIndex + (payload.position === "after" ? 1 : 0);
      }
    }

    source.parentId = targetParentId;
    withoutSource.splice(insertIndex, 0, source);
    workspace.folders = withoutSource;
  }

  if (dragState.value.type === "request") {
    const source = workspace.requests.find(
      (req) => req.id === dragState.value!.id,
    );
    if (!source) return;
    if (targetId === source.id) return;

    const withoutSource = workspace.requests.filter(
      (req) => req.id !== source.id,
    );

    let insertIndex = withoutSource.length;
    if (targetId) {
      const targetIndex = withoutSource.findIndex(
        (req) => req.id === targetId && req.folderId === targetParentId,
      );
      if (targetIndex >= 0) {
        insertIndex = targetIndex + (payload.position === "after" ? 1 : 0);
      }
    }

    source.folderId = targetParentId;
    withoutSource.splice(insertIndex, 0, source);
    workspace.requests = withoutSource;
  }

  dragState.value = null;
  dropIndicator.value = null;
}

function clearDropState() {
  dropIndicator.value = null;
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
        <div
          v-for="folder in rootFolders"
          :key="folder.id"
          class="tree-item-wrapper"
          @dragover.prevent="
            handleDragOver({
              type: dragState?.type || 'folder',
              id: folder.id,
              parentId: null,
              position: 'after',
            })
          "
          @dragleave="clearDropState()"
          @drop.prevent="
            handleDropOnTarget({
              type: dragState?.type || 'folder',
              id: folder.id,
              parentId: null,
              position: 'after',
            })
          "
        >
          <WorkspaceFolder
            :folder="folder"
            :workspace="currentWorkspace"
            :open-request-ids="openRequestIds"
            :parent-id="null"
            :drop-indicator="dropIndicator"
            @drag-start="handleDragStart"
            @drag-over="handleDragOver"
            @drop-target="handleDropOnTarget"
            @clear-drop="clearDropState"
            @create-folder="handleCreateSubfolder($event)"
            @delete-folder="
              promptDeleteFolder({ id: $event.folderId, name: $event.name })
            "
            @create-request="handleCreateFolderRequest($event)"
            @open-request="emit('open-request', $event)"
            @delete-request="
              promptDeleteRequest({ id: $event.requestId, name: $event.name })
            "
          />
        </div>

        <div
          v-for="req in rootRequests"
          :key="req.id"
          class="tree-item-wrapper"
          @dragover.prevent="
            handleDragOver({
              type: dragState?.type || 'request',
              id: req.id,
              parentId: null,
              position: 'after',
            })
          "
          @dragleave="clearDropState()"
          @drop.prevent="
            handleDropOnTarget({
              type: dragState?.type || 'request',
              id: req.id,
              parentId: null,
              position: 'after',
            })
          "
        >
          <WorkspaceItem
            :request="req"
            :is-root="true"
            :parent-id="null"
            :drop-indicator="dropIndicator"
            :is-open="openRequestIds.includes(req.id)"
            @drag-start="handleDragStart"
            @drag-over="handleDragOver"
            @drop-target="handleDropOnTarget"
            @clear-drop="clearDropState"
            @open-request="emit('open-request', $event)"
            @delete-request="
              promptDeleteRequest({ id: $event.requestId, name: $event.name })
            "
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
@import "./../../styles/sidebar/workspaces/workspaces-panel.css";
</style>
