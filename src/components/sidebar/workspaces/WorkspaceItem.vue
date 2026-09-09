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
  canPasteRequest?: boolean;
  activeRequestId?: string;
}>();

const indicatorColor = getCollectionColor(props.request.id);
const contextMenu = ref<{ x: number; y: number } | null>(null);
const showMoveToFolderMenu = ref(false);
const showMoveToMenu = ref(false);
const showBeforeMenu = ref(false);
const showAfterMenu = ref(false);

const emit = defineEmits<{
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
}>();

const siblingRequests = computed(() => {
  if (!props.workspace) return [];
  return props.workspace.requests.filter(
    (r) => r.folderId === props.parentId && r.id !== props.request.id,
  );
});

const folderTargetOptions = computed(() => {
  if (!props.workspace)
    return [] as Array<{ id: string | null; label: string }>;

  const options: Array<{ id: string | null; label: string }> = [];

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

  const visibleRoots = props.workspace.folders.filter(
    (folder) => folder.parentId == null,
  );

  for (const folder of visibleRoots) {
    options.push({
      id: folder.id,
      label: `${"  ".repeat(0)}${folder.name}`,
    });
    addFolderOptions(folder.id, 1);
  }

  return options.filter((option) => option.id !== props.request.folderId);
});

function openContextMenu(event: MouseEvent) {
  event.preventDefault();
  window.getSelection()?.removeAllRanges();
  showMoveToFolderMenu.value = false;
  showMoveToMenu.value = false;
  showBeforeMenu.value = false;
  showAfterMenu.value = false;
  contextMenu.value = { x: event.clientX, y: event.clientY };
}

function closeContextMenu() {
  contextMenu.value = null;
  showMoveToFolderMenu.value = false;
  showMoveToMenu.value = false;
  showBeforeMenu.value = false;
  showAfterMenu.value = false;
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

function handleReorder(targetId: string, position: "before" | "after") {
  emit("reorder-request", {
    requestId: props.request.id,
    targetId,
    position,
    parentId: props.parentId ?? null,
  });
  closeContextMenu();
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
  <div
    class="request-item"
    :class="{
      'root-req': isRoot,
      active: activeRequestId === request.id,
    }"
    @click="emit('open-request', request)"
    @mousedown.right.prevent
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
    @contextmenu.prevent="closeContextMenu"
  >
    <button class="context-menu-item danger" @click="handleDelete">
      <span class="context-menu-label">
        <span class="context-menu-icon" aria-hidden="true">🗑️</span>
        <span>Delete request</span>
      </span>
    </button>

    <button
      class="context-menu-item"
      @click="
        emit('copy-request', request);
        closeContextMenu();
      "
    >
      <span class="context-menu-label">
        <span class="context-menu-icon" aria-hidden="true">⧉</span>
        <span>Copy request</span>
      </span>
    </button>

    <button
      v-if="canPasteRequest"
      class="context-menu-item"
      @click="
        emit('paste-request', parentId ?? null);
        closeContextMenu();
      "
    >
      <span class="context-menu-label">
        <span class="context-menu-icon" aria-hidden="true">📋</span>
        <span>Paste request</span>
      </span>
    </button>

    <div v-if="siblingRequests.length > 0" class="context-menu-subsection">
      <button
        class="context-menu-item"
        @click="showMoveToMenu = !showMoveToMenu"
      >
        <span class="context-menu-label">
          <span class="context-menu-icon" aria-hidden="true">↕️</span>
          <span>Move to...</span>
        </span>
      </button>

      <div v-if="showMoveToMenu" class="context-menu-submenu">
        <!-- Before Submenu -->
        <button
          class="context-menu-item"
          @click="showBeforeMenu = !showBeforeMenu"
        >
          <span class="context-menu-label">
            <span class="context-menu-icon" aria-hidden="true">⤴️</span>
            <span>Before</span>
          </span>
        </button>
        <div v-if="showBeforeMenu" class="context-menu-submenu">
          <button
            v-for="sibling in siblingRequests"
            :key="sibling.id"
            class="context-menu-item submenu-item"
            @click="handleReorder(sibling.id, 'before')"
          >
            <span class="context-menu-label">
              <span
                class="method-badge small"
                :class="sibling.method.toLowerCase()"
                >{{ sibling.method }}</span
              >
              <span>{{ sibling.name }}</span>
            </span>
          </button>
        </div>

        <!-- After Submenu -->
        <button
          class="context-menu-item"
          @click="showAfterMenu = !showAfterMenu"
        >
          <span class="context-menu-label">
            <span class="context-menu-icon" aria-hidden="true">⤵️</span>
            <span>After</span>
          </span>
        </button>
        <div v-if="showAfterMenu" class="context-menu-submenu">
          <button
            v-for="sibling in siblingRequests"
            :key="sibling.id"
            class="context-menu-item submenu-item"
            @click="handleReorder(sibling.id, 'after')"
          >
            <span class="context-menu-label">
              <span
                class="method-badge small"
                :class="sibling.method.toLowerCase()"
                >{{ sibling.method }}</span
              >
              <span>{{ sibling.name }}</span>
            </span>
          </button>
        </div>
      </div>
    </div>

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
  padding: 6px 12px;
  border-radius: 4px;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  transition: background 0.15s;
  height: 19px;
}

.request-item:hover {
  background: #2a2d2e;
}

.request-item.active {
  background: #37373d;
  border-left: 3px solid #3b82f6;
  background-color: rgba(255, 255, 255, 0.06);
  border-top-left-radius: 3px;
  border-bottom-left-radius: 3px;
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
.method-badge.small {
  font-size: 8px;
  width: 32px;
  text-align: right;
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
  max-height: 220px;
  overflow-y: auto;
  overflow-x: hidden;
  padding-right: 4px;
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
  max-height: calc(100vh - 16px);
  background: #1f1f1f;
  border: 1px solid #3a3a3a;
  border-radius: 8px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
  overflow-y: auto;
  overflow-x: hidden;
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
