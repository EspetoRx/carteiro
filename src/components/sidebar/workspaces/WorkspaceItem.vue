<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import type { SavedRequest, Workspace } from "../../../types/sidebar";
import { getCollectionColor } from "../../../utils/collectionColors";

const props = defineProps<{
  request: SavedRequest;
  workspace?: Workspace;
  isRoot?: boolean;
  isOpen?: boolean;
  parentId?: string | null;
  requestIndex?: number;
  requestCount?: number;
}>();

const indicatorColor = getCollectionColor(props.request.id);
const contextMenu = ref<{ x: number; y: number } | null>(null);
const showMoveToFolderMenu = ref(false);

const emit = defineEmits<{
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

const folderTargetOptions = computed(() => {
  if (!props.workspace)
    return [] as Array<{ id: string | null; label: string }>;

  const options: Array<{ id: string | null; label: string }> = [];

  if (props.request.folderId !== null) {
    options.push({ id: null, label: "Root" });
  }

  const addFolderOptions = (parentId: string | null, depth: number) => {
    const children = props
      .workspace!.folders.filter((folder) => folder.parentId === parentId)
      .filter((folder) => folder.id !== props.request.folderId);

    for (const folder of children) {
      options.push({
        id: folder.id,
        label: `${"  ".repeat(depth)}${folder.name}`,
      });
      addFolderOptions(folder.id, depth + 1);
    }
  };

  addFolderOptions(null, 0);
  return options;
});

function openContextMenu(event: MouseEvent) {
  event.preventDefault();
  showMoveToFolderMenu.value = false;
  contextMenu.value = { x: event.clientX, y: event.clientY };
}

function closeContextMenu() {
  contextMenu.value = null;
  showMoveToFolderMenu.value = false;
}

function handleDelete() {
  emit("delete-request", {
    requestId: props.request.id,
    name: props.request.name,
  });
  closeContextMenu();
}

function handleMoveToFolder(folderId: string | null) {
  emit("move-request-to-folder", {
    requestId: props.request.id,
    folderId,
  });
  closeContextMenu();
}

function handleMoveUp() {
  emit("move-request-up", {
    requestId: props.request.id,
    parentId: props.parentId ?? null,
  });
  closeContextMenu();
}

function handleMoveDown() {
  emit("move-request-down", {
    requestId: props.request.id,
    parentId: props.parentId ?? null,
  });
  closeContextMenu();
}

function handleMoveToTop() {
  emit("move-request-top", {
    requestId: props.request.id,
    parentId: props.parentId ?? null,
  });
  closeContextMenu();
}

function handleMoveToBottom() {
  emit("move-request-bottom", {
    requestId: props.request.id,
    parentId: props.parentId ?? null,
  });
  closeContextMenu();
}

onMounted(() => {
  document.addEventListener("click", closeContextMenu);
});

onBeforeUnmount(() => {
  document.removeEventListener("click", closeContextMenu);
});
</script>

<template>
  <div
    class="request-item"
    :class="{ 'root-req': isRoot }"
    @click="emit('open-request', request)"
    @contextmenu.prevent="openContextMenu($event)"
  >
    <span
      v-if="isOpen"
      class="collection-indicator"
      :style="{
        backgroundColor: indicatorColor,
        boxShadow: `0 0 6px ${indicatorColor}`,
      }"
      title="Requisição aberta em aba"
    ></span>

    <span class="method-badge" :class="request.method.toLowerCase()">
      {{ request.method }}
    </span>
    <span class="req-name" :title="request.name">{{ request.name }}</span>
    <button
      class="tiny-btn danger req-delete"
      title="Delete Request"
      @click.stop="
        emit('delete-request', { requestId: request.id, name: request.name })
      "
    >
      ×
    </button>
  </div>

  <div
    v-if="contextMenu"
    class="collection-context-menu"
    :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
    @click.stop
  >
    <button class="context-menu-item danger" @click="handleDelete">
      <span class="context-menu-label">
        <span class="context-menu-icon" aria-hidden="true">🗑️</span>
        <span>Delete request</span>
      </span>
    </button>
    <button
      v-if="(requestIndex ?? 0) > 0"
      class="context-menu-item"
      @click="handleMoveUp"
    >
      <span class="context-menu-label">
        <span class="context-menu-icon" aria-hidden="true">↑</span>
        <span>Move up</span>
      </span>
    </button>
    <button
      v-if="
        (requestCount ?? 0) > 0 && (requestIndex ?? 0) < (requestCount ?? 1) - 1
      "
      class="context-menu-item"
      @click="handleMoveDown"
    >
      <span class="context-menu-label">
        <span class="context-menu-icon" aria-hidden="true">↓</span>
        <span>Move down</span>
      </span>
    </button>
    <button
      v-if="(requestCount ?? 0) > 1"
      class="context-menu-item"
      @click="handleMoveToTop"
    >
      <span class="context-menu-label">
        <span class="context-menu-icon" aria-hidden="true">⇡</span>
        <span>Move all up</span>
      </span>
    </button>
    <button
      v-if="(requestCount ?? 0) > 1"
      class="context-menu-item"
      @click="handleMoveToBottom"
    >
      <span class="context-menu-label">
        <span class="context-menu-icon" aria-hidden="true">⇣</span>
        <span>Move all down</span>
      </span>
    </button>

    <div
      v-if="
        workspace &&
        (folderTargetOptions.length > 0 || request.folderId !== null)
      "
      class="context-menu-subsection"
    >
      <button
        class="context-menu-item"
        @click="showMoveToFolderMenu = !showMoveToFolderMenu"
      >
        <span class="context-menu-label">
          <span class="context-menu-icon" aria-hidden="true">📁</span>
          <span>Move to folder</span>
        </span>
      </button>

      <div v-if="showMoveToFolderMenu" class="context-menu-submenu">
        <button
          v-if="request.folderId !== null"
          class="context-menu-item submenu-item"
          @click="handleMoveToFolder(null)"
        >
          <span class="context-menu-label">
            <span class="context-menu-icon" aria-hidden="true">↩</span>
            <span>Root</span>
          </span>
        </button>

        <button
          v-for="folderOption in folderTargetOptions"
          :key="folderOption.id ?? 'root'"
          class="context-menu-item submenu-item"
          @click="handleMoveToFolder(folderOption.id)"
        >
          <span class="context-menu-label">
            <span class="context-menu-icon" aria-hidden="true">📁</span>
            <span>{{ folderOption.label }}</span>
          </span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.request-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.15s;
}

.request-item:hover {
  background: #2a2d2e;
}

.req-delete {
  display: none;
  margin-left: auto;
}

.request-item:hover .req-delete {
  display: inline-block;
}

.tiny-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 12px;
  cursor: pointer;
  padding: 0 4px;
  border-radius: 3px;
}

.tiny-btn.danger:hover {
  color: #e06c75;
}

.method-badge {
  font-size: 10px;
  font-weight: bold;
}
.method-badge.get {
  color: #61afef;
}
.method-badge.post {
  color: #98c379;
}
.method-badge.put {
  color: #e5c07b;
}
.method-badge.delete {
  color: #e06c75;
}
.method-badge.patch {
  color: #d19a66;
}

.req-name {
  font-size: 12px;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

.collection-indicator {
  width: 6px;
  height: 6px;
  background-color: #61afef;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 0 4px rgba(97, 175, 239, 0.6);
}

.context-menu-subsection {
  display: flex;
  flex-direction: column;
}

.context-menu-submenu {
  display: flex;
  flex-direction: column;
  padding-left: 12px;
  border-left: 1px solid rgba(255, 255, 255, 0.08);
  margin-left: 8px;
  margin-top: 2px;
}

.submenu-item {
  padding-left: 8px;
  font-size: 11px;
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
