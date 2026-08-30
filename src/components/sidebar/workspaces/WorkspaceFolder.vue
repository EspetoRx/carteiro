<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import type { Workspace, Folder, SavedRequest } from "../../../types/sidebar";
import WorkspaceItem from "./WorkspaceItem.vue";

const props = defineProps<{
  folder: Folder;
  workspace: Workspace;
  openRequestIds: string[];
  parentId?: string | null;
}>();

const emit = defineEmits<{
  (e: "create-folder", parentId: string | null): void;
  (e: "delete-folder", payload: { folderId: string; name: string }): void;
  (e: "create-request", folderId: string | null): void;
  (e: "open-request", req: SavedRequest): void;
  (e: "delete-request", payload: { requestId: string; name: string }): void;
  (
    e: "move-request-to-folder",
    payload: { requestId: string; folderId: string | null },
  ): void;
  (
    e: "move-request-up",
    payload: { requestId: string; parentId: string | null },
  ): void;
  (
    e: "move-request-down",
    payload: { requestId: string; parentId: string | null },
  ): void;
  (
    e: "move-request-top",
    payload: { requestId: string; parentId: string | null },
  ): void;
  (
    e: "move-request-bottom",
    payload: { requestId: string; parentId: string | null },
  ): void;
}>();

const isExpanded = ref(false);
const contextMenu = ref<{ x: number; y: number } | null>(null);

function toggle() {
  isExpanded.value = !isExpanded.value;
}

function openContextMenu(event: MouseEvent) {
  event.preventDefault();
  contextMenu.value = { x: event.clientX, y: event.clientY };
}

function closeContextMenu() {
  contextMenu.value = null;
}

function getSubFolders(parentId: string) {
  return props.workspace.folders.filter((f) => f.parentId === parentId);
}

function getRequests(folderId: string) {
  return props.workspace.requests.filter((r) => r.folderId === folderId);
}

onMounted(() => {
  document.addEventListener("click", closeContextMenu);
});

onBeforeUnmount(() => {
  document.removeEventListener("click", closeContextMenu);
});
</script>

<template>
  <div class="folder-container">
    <div
      class="folder-header"
      @click="toggle"
      @contextmenu.prevent="openContextMenu($event)"
    >
      <span class="folder-arrow">{{ isExpanded ? "▼" : "▶" }}</span>
      <span class="folder-icon">📁</span>
      <span class="folder-name" :title="folder.name">{{ folder.name }}</span>

      <div class="folder-actions" @click.stop>
        <button
          class="tiny-btn"
          title="New Subfolder"
          @click="emit('create-folder', folder.id)"
        >
          📁+
        </button>
        <button
          class="tiny-btn"
          title="New Request"
          @click="emit('create-request', folder.id)"
        >
          ⚡+
        </button>
        <button
          class="tiny-btn danger"
          title="Delete Folder"
          @click="
            emit('delete-folder', { folderId: folder.id, name: folder.name })
          "
        >
          ×
        </button>
      </div>
    </div>

    <div v-if="isExpanded" class="folder-content">
      <WorkspaceFolder
        v-for="subFolder in getSubFolders(folder.id)"
        :key="subFolder.id"
        :folder="subFolder"
        :workspace="workspace"
        :parent-id="folder.id"
        :open-request-ids="openRequestIds"
        @create-folder="emit('create-folder', $event)"
        @delete-folder="emit('delete-folder', $event)"
        @create-request="emit('create-request', $event)"
        @open-request="emit('open-request', $event)"
        @delete-request="emit('delete-request', $event)"
        @move-request-to-folder="emit('move-request-to-folder', $event)"
        @move-request-up="emit('move-request-up', $event)"
        @move-request-down="emit('move-request-down', $event)"
        @move-request-top="emit('move-request-top', $event)"
        @move-request-bottom="emit('move-request-bottom', $event)"
      />

      <WorkspaceItem
        v-for="request in getRequests(folder.id)"
        :key="request.id"
        :request="request"
        :workspace="workspace"
        :parent-id="folder.id"
        :request-index="
          [...getSubFolders(folder.id), ...getRequests(folder.id)].findIndex(
            (item) => item.id === request.id,
          )
        "
        :request-count="
          [...getSubFolders(folder.id), ...getRequests(folder.id)].length
        "
        :is-open="openRequestIds.includes(request.id)"
        @open-request="emit('open-request', $event)"
        @delete-request="emit('delete-request', $event)"
        @move-request-to-folder="emit('move-request-to-folder', $event)"
        @move-request-up="emit('move-request-up', $event)"
        @move-request-down="emit('move-request-down', $event)"
        @move-request-top="emit('move-request-top', $event)"
        @move-request-bottom="emit('move-request-bottom', $event)"
      />
    </div>
  </div>

  <div
    v-if="contextMenu"
    class="collection-context-menu"
    :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
    @click.stop
  >
    <button
      class="context-menu-item danger"
      @click="
        emit('delete-folder', { folderId: folder.id, name: folder.name });
        closeContextMenu();
      "
    >
      <span class="context-menu-label">
        <span class="context-menu-icon" aria-hidden="true">🗑️</span>
        <span>Delete folder</span>
      </span>
    </button>
  </div>
</template>

<style scoped>
.folder-container {
  display: flex;
  flex-direction: column;
  border-radius: 4px;
}

.folder-header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
}

.folder-header:hover {
  background: #2a2d2e;
}

.folder-arrow {
  font-size: 9px;
  color: var(--text-muted);
  width: 10px;
}

.folder-name {
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--text-main);
}

.folder-actions {
  display: none;
  gap: 2px;
}

.folder-header:hover .folder-actions {
  display: flex;
}

.tiny-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 11px;
  cursor: pointer;
  padding: 1px 4px;
  border-radius: 3px;
}

.tiny-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: var(--text-main);
}

.tiny-btn.danger:hover {
  color: #e06c75;
}

.folder-content {
  padding-left: 14px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 2px;
}

.collection-context-menu {
  position: fixed;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  min-width: 170px;
  background: #1f1f1f;
  border: 1px solid #3a3a3a;
  border-radius: 8px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
  overflow: hidden;
}

.context-menu-item {
  background: transparent;
  color: #e7e7e7;
  border: none;
  text-align: left;
  padding: 8px 12px;
  font-size: 12px;
  cursor: pointer;
}

.context-menu-item:hover {
  background: #2b2b2b;
}

.context-menu-item.danger {
  color: #f4a5ad;
}

.context-menu-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.context-menu-icon {
  display: inline-flex;
  width: 14px;
  justify-content: center;
  font-size: 12px;
}
</style>
