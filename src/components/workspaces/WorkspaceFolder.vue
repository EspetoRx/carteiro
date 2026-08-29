<script setup lang="ts">
import { ref } from "vue";
import type { Workspace, Folder, SavedRequest } from "../../types/sidebar";
import WorkspaceItem from "./WorkspaceItem.vue";

const props = defineProps<{
  folder: Folder;
  workspace: Workspace;
  openRequestIds: string[]; // Recebe IDs das abas abertas
}>();

const emit = defineEmits<{
  (e: "create-folder", parentId: string | null): void;
  (e: "delete-folder", payload: { folderId: string; name: string }): void;
  (e: "create-request", folderId: string | null): void;
  (e: "open-request", req: SavedRequest): void;
  (e: "delete-request", payload: { requestId: string; name: string }): void;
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
  <div class="folder-container">
    <div class="folder-header" @click="toggle">
      <span class="folder-arrow">{{ isExpanded ? "▼" : "▶" }}</span>
      <span class="folder-icon">📁</span>
      <span class="folder-name" :title="folder.name">{{ folder.name }}</span>

      <div class="folder-actions" @click.stop>
        <button
          class="tiny-btn"
          title="Nova Subpasta"
          @click="emit('create-folder', folder.id)"
        >
          📁+
        </button>
        <button
          class="tiny-btn"
          title="Nova Requisição"
          @click="emit('create-request', folder.id)"
        >
          ⚡+
        </button>
        <button
          class="tiny-btn danger"
          title="Excluir Pasta"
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
        :open-request-ids="openRequestIds"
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
        :is-open="openRequestIds.includes(req.id)"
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
</style>
