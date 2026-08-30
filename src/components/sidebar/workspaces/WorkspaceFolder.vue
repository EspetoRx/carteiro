<script setup lang="ts">
import { ref } from "vue";
import type { Workspace, Folder, SavedRequest } from "../../../types/sidebar";
import WorkspaceItem from "./WorkspaceItem.vue";

const props = defineProps<{
  folder: Folder;
  workspace: Workspace;
  openRequestIds: string[];
  parentId?: string | null;
  dropIndicator?: {
    type: "folder" | "request";
    parentId: string | null;
    targetId: string | null;
    position: "before" | "after";
  } | null;
}>();

const emit = defineEmits<{
  (e: "create-folder", parentId: string | null): void;
  (e: "delete-folder", payload: { folderId: string; name: string }): void;
  (e: "create-request", folderId: string | null): void;
  (e: "open-request", req: SavedRequest): void;
  (e: "delete-request", payload: { requestId: string; name: string }): void;
  (
    e: "drag-start",
    payload: {
      type: "folder" | "request";
      id: string;
      parentId: string | null;
    },
  ): void;
  (
    e: "drag-over",
    payload: {
      type: "folder" | "request";
      id: string | null;
      parentId: string | null;
      position: "before" | "after";
    },
  ): void;
  (
    e: "drop-target",
    payload: {
      type: "folder" | "request";
      id: string | null;
      parentId: string | null;
      position: "before" | "after";
    },
  ): void;
  (e: "clear-drop"): void;
}>();

const isExpanded = ref(false);

function toggle() {
  isExpanded.value = !isExpanded.value;
}

function getSubFolders(parentId: string) {
  return props.workspace.folders.filter((f) => f.parentId === parentId);
}

function getRequests(folderId: string) {
  return props.workspace.requests.filter((r) => r.folderId === folderId);
}
</script>

<template>
  <div
    class="folder-container"
    :class="{
      'drop-target-before':
        dropIndicator?.targetId === folder.id &&
        dropIndicator.position === 'before',
      'drop-target-after':
        dropIndicator?.targetId === folder.id &&
        dropIndicator.position === 'after',
    }"
    draggable="true"
    @dragstart="
      emit('drag-start', {
        type: 'folder',
        id: folder.id,
        parentId: parentId ?? null,
      })
    "
    @dragover.prevent="
      emit('drag-over', {
        type: 'folder',
        id: folder.id,
        parentId: parentId ?? null,
        position: 'after',
      })
    "
    @drop.prevent="
      emit('drop-target', {
        type: 'folder',
        id: folder.id,
        parentId: parentId ?? null,
        position: 'after',
      })
    "
    @dragleave="emit('clear-drop')"
  >
    <div class="folder-header" @click="toggle">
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
        v-for="sub in getSubFolders(folder.id)"
        :key="sub.id"
        :folder="sub"
        :workspace="workspace"
        :parent-id="folder.id"
        :open-request-ids="openRequestIds"
        :drop-indicator="dropIndicator"
        @drag-start="emit('drag-start', $event)"
        @drag-over="emit('drag-over', $event)"
        @drop-target="emit('drop-target', $event)"
        @clear-drop="emit('clear-drop')"
        @create-folder="emit('create-folder', $event)"
        @delete-folder="emit('delete-folder', $event)"
        @create-request="emit('create-request', $event)"
        @open-request="emit('open-request', $event)"
        @delete-request="emit('delete-request', $event)"
      />

      <WorkspaceItem
        v-for="req in getRequests(folder.id)"
        :key="req.id"
        :request="req"
        :parent-id="folder.id"
        :drop-indicator="dropIndicator"
        :is-open="openRequestIds.includes(req.id)"
        @drag-start="emit('drag-start', $event)"
        @drag-over="emit('drag-over', $event)"
        @drop-target="emit('drop-target', $event)"
        @clear-drop="emit('clear-drop')"
        @open-request="emit('open-request', $event)"
        @delete-request="emit('delete-request', $event)"
      />
    </div>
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

.folder-container.drop-target-before,
.folder-container.drop-target-after {
  position: relative;
}

.folder-container.drop-target-before::before,
.folder-container.drop-target-after::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  height: 2px;
  background: #3b82f6;
  border-radius: 999px;
  z-index: 2;
}

.folder-container.drop-target-before::before {
  top: -2px;
}

.folder-container.drop-target-after::after {
  bottom: -2px;
}
</style>
