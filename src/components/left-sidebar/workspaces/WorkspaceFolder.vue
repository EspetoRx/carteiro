<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import type {
  Workspace,
  Folder,
  SavedRequest,
} from "../../../types/sidebar.ts";
import WorkspaceItem from "./WorkspaceItem.vue";
import { VueDraggableNext as Draggable } from "vue-draggable-next";

type SiblingEntry =
  | { kind: "folder"; folder: Folder }
  | { kind: "request"; request: SavedRequest };

type DragChange = {
  added?: { element: SiblingEntry };
};

const props = defineProps<{
  folder: Folder;
  workspace: Workspace;
  openRequestIds: string[];
  parentId?: string | null;
  canPasteRequest?: boolean;
  activeRequestId?: string | null;
  expandedFolderIds?: string[];
}>();

const emit = defineEmits<{
  (e: "create-folder", parentId: string | null): void;
  (e: "delete-folder", payload: { folderId: string; name: string }): void;
  (e: "create-request", folderId: string | null): void;
  (e: "open-request", req: SavedRequest): void;
  (e: "delete-request", payload: { requestId: string; name: string }): void;
  (e: "copy-request", request: SavedRequest): void;
  (e: "paste-request", folderId: string | null): void;
  (
    e: "move-request-to-folder",
    payload: { requestId: string; folderId: string | null },
  ): void;
  (
    e: "reorder-request",
    payload: {
      requestId: string;
      targetId: string;
      position: "before" | "after";
      parentId: string | null;
    },
  ): void;
  (
    e: "reorder-siblings",
    payload: {
      parentId: string;
      entries: SiblingEntry[];
      movedEntry?: SiblingEntry;
    },
  ): void;
}>();

const contextMenu = ref<{ x: number; y: number } | null>(null);
// Inicializa expandido se esta pasta faz parte da árvore ancestral da requisição ativa
const isExpanded = ref(
  props.expandedFolderIds?.includes(props.folder.id) ?? false,
);

// Observa mudanças para expandir automaticamente caso o usuário troque de aba ativa
watch(
  () => props.expandedFolderIds,
  (newIds) => {
    if (newIds?.includes(props.folder.id)) {
      isExpanded.value = true;
    }
  },
  { deep: true },
);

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

const siblingEntries = ref<SiblingEntry[]>([]);

function getOrderedSiblingEntries(): SiblingEntry[] {
  return [
    ...getSubFolders(props.folder.id).map((folder) => ({
      kind: "folder" as const,
      folder,
    })),
    ...getRequests(props.folder.id).map((request) => ({
      kind: "request" as const,
      request,
    })),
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

watch(
  () =>
    getOrderedSiblingEntries()
      .map(
        (entry) =>
          `${entry.kind}:${entry.kind === "folder" ? entry.folder.id : entry.request.id}`,
      )
      .join("|"),
  () => {
    siblingEntries.value = getOrderedSiblingEntries();
  },
  { immediate: true },
);

function handleDragEnd() {
  emit("reorder-siblings", {
    parentId: props.folder.id,
    entries: siblingEntries.value,
  });
}

function canMoveEntry(event: { draggedContext?: { element?: SiblingEntry } }) {
  const entry = event.draggedContext?.element;
  if (!entry || entry.kind !== "folder") return true;

  let parentId: string | null | undefined = props.folder.id;
  const visited = new Set<string>();
  while (parentId && !visited.has(parentId)) {
    if (parentId === entry.folder.id) return false;
    visited.add(parentId);
    parentId = props.workspace.folders.find(
      (folder) => folder.id === parentId,
    )?.parentId;
  }

  return true;
}

function handleChange(change: DragChange) {
  if (!change.added) return;
  emit("reorder-siblings", {
    parentId: props.folder.id,
    entries: siblingEntries.value,
    movedEntry: change.added.element,
  });
}

onMounted(() => {
  document.addEventListener("click", closeContextMenu);
  document.addEventListener("contextmenu", closeContextMenu, true);
});

onBeforeUnmount(() => {
  document.removeEventListener("click", closeContextMenu);
  document.removeEventListener("contextmenu", closeContextMenu, true);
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
      <Draggable
        v-model="siblingEntries"
        class="folder-draggable-list"
        item-key="id"
        :animation="150"
        ghost-class="tree-item--ghost"
        chosen-class="tree-item--chosen"
        drag-class="tree-item--dragging"
        :fallback-on-body="true"
        :force-fallback="true"
        :fallback-tolerance="3"
        :group="{ name: 'workspace-collection', pull: true, put: true }"
        :move="canMoveEntry"
        @change="handleChange"
        @end="handleDragEnd"
      >
        <div
          v-for="(entry, index) in siblingEntries"
          :key="entry.kind === 'folder' ? entry.folder.id : entry.request.id"
          class="tree-item-wrapper"
        >
          <WorkspaceFolder
            v-if="entry.kind === 'folder'"
            :folder="entry.folder"
            :workspace="workspace"
            :parent-id="folder.id"
            :can-paste-request="canPasteRequest"
            :open-request-ids="openRequestIds"
            :active-request-id="activeRequestId"
            :expanded-folder-ids="expandedFolderIds"
            @create-folder="emit('create-folder', $event)"
            @delete-folder="emit('delete-folder', $event)"
            @create-request="emit('create-request', $event)"
            @open-request="emit('open-request', $event)"
            @delete-request="emit('delete-request', $event)"
            @move-request-to-folder="emit('move-request-to-folder', $event)"
            @reorder-request="emit('reorder-request', $event)"
            @reorder-siblings="emit('reorder-siblings', $event)"
            @copy-request="emit('copy-request', $event)"
            @paste-request="emit('paste-request', $event)"
          />

          <WorkspaceItem
            v-else
            :request="entry.request"
            :workspace="workspace"
            :parent-id="folder.id"
            :can-paste-request="canPasteRequest"
            :request-index="index"
            :request-count="siblingEntries.length"
            :is-open="openRequestIds.includes(entry.request.id)"
            :active-request-id="activeRequestId"
            @open-request="emit('open-request', $event)"
            @delete-request="emit('delete-request', $event)"
            @move-request-to-folder="emit('move-request-to-folder', $event)"
            @reorder-request="emit('reorder-request', $event)"
            @copy-request="emit('copy-request', $event)"
            @paste-request="emit('paste-request', $event)"
          />
        </div>
      </Draggable>
    </div>
  </div>

  <div
    v-if="contextMenu"
    class="collection-context-menu"
    :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
    @click.stop
    @contextmenu.prevent="closeContextMenu"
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
    <button
      v-if="canPasteRequest"
      class="context-menu-item"
      @click="
        emit('paste-request', folder.id);
        closeContextMenu();
      "
    >
      <span class="context-menu-label">
        <span class="context-menu-icon" aria-hidden="true">📋</span>
        <span>Paste request here</span>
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
  max-height: calc(100vh - 16px);
  background: #1f1f1f;
  border: 1px solid #3a3a3a;
  border-radius: 8px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
  overflow-y: auto;
  overflow-x: hidden;
}

.context-menu-subsection {
  display: flex;
  flex-direction: column;
  max-height: 240px;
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
