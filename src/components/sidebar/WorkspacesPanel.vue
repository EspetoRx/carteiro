<script setup lang="ts">
import { computed } from "vue";
import type { Workspace, SavedRequest } from "../../types/sidebar";
import type { HttpMethod } from "../../types/http";
import type { Tab } from "../../types/tab";
import WorkspaceSelector from "./../workspaces/WorkspaceSelector.vue";
import WorkspaceFolder from "./../workspaces/WorkspaceFolder.vue";
import WorkspaceItem from "./../workspaces/WorkspaceItem.vue";
import WorkspaceModals from "./../workspaces/WorkspaceModals.vue";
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
        >
          <WorkspaceFolder
            :folder="folder"
            :workspace="currentWorkspace"
            :open-request-ids="openRequestIds"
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
        >
          <WorkspaceItem
            :request="req"
            :is-root="true"
            :is-open="openRequestIds.includes(req.id)"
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
