<!-- src/components/left-sidebar/workspaces/WorkspaceItem.vue -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import type { SavedRequest, Workspace } from "../../../types/sidebar";
import { getCollectionColor } from "../../../utils/collectionColors";
import {
  PhArrowElbowDownRight,
  PhArrowElbowRightDown,
  PhArrowElbowRightUp,
  PhCaretUpDown,
  PhClipboard,
  PhCopy,
  PhFile,
  PhFolder,
  PhTrash,
  PhX,
  PhArrowBendUpLeft,
} from "@phosphor-icons/vue";

const props = defineProps<{
  request: SavedRequest;
  workspace?: Workspace;
  isRoot?: boolean;
  isOpen?: boolean;
  parentId?: string | null;
  requestIndex?: number;
  requestCount?: number;
  canPasteRequest?: boolean;
  activeRequestId?: string | null;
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

const isActive = computed(() => {
  return props.activeRequestId === props.request.id;
});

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
      active: isActive,
      'is-open': isOpen,
    }"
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
    <PhFile :size="18"></PhFile>
    <span
      v-if="request.protocol && request.protocol !== 'http'"
      class="method-badge"
      :class="request.protocol.toLowerCase()"
    >
      {{
        request.protocol === 'websocket'
          ? 'WS'
          : request.protocol === 'socketio'
            ? 'SIO'
            : request.protocol === 'graphql'
              ? 'GQL'
              : request.protocol === 'grpc'
                ? 'GRPC'
                : request.protocol === 'mqtt'
                  ? 'MQTT'
                  : request.protocol === 'eventstream'
                    ? 'SSE'
                    : request.protocol.toUpperCase()
      }}
    </span>
    <span v-else class="method-badge" :class="request.method.toLowerCase()">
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
      <PhX :size="12" weight="bold" aria-hidden="true" />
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
        <span class="context-menu-icon" aria-hidden="true"
          ><PhTrash :size="14"></PhTrash
        ></span>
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
        <span class="context-menu-icon" aria-hidden="true"
          ><PhCopy :size="14"></PhCopy
        ></span>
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
        <span class="context-menu-icon" aria-hidden="true"
          ><PhClipboard :size="14"></PhClipboard
        ></span>
        <span>Paste request</span>
      </span>
    </button>

    <div v-if="siblingRequests.length > 0" class="context-menu-subsection">
      <button
        class="context-menu-item"
        @click="showMoveToMenu = !showMoveToMenu"
      >
        <span class="context-menu-label">
          <span class="context-menu-icon" aria-hidden="true"
            ><PhCaretUpDown :size="14"></PhCaretUpDown
          ></span>
          <span>Move to...</span>
        </span>
      </button>

      <div v-if="showMoveToMenu" class="context-menu-submenu">
        <button
          class="context-menu-item"
          @click="showBeforeMenu = !showBeforeMenu"
        >
          <span class="context-menu-label">
            <span class="context-menu-icon" aria-hidden="true"
              ><PhArrowElbowRightUp></PhArrowElbowRightUp
            ></span>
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

        <button
          class="context-menu-item"
          @click="showAfterMenu = !showAfterMenu"
        >
          <span class="context-menu-label">
            <span class="context-menu-icon" aria-hidden="true"
              ><PhArrowElbowRightDown></PhArrowElbowRightDown
            ></span>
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
          <span class="context-menu-icon" aria-hidden="true"
            ><PhFolder :size="14"></PhFolder
          ></span>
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
            <PhArrowBendUpLeft
              class="context-menu-icon"
              :size="14"
              aria-hidden="true"
            />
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
            <span class="context-menu-icon" aria-hidden="true"
              ><PhFolder :size="14"></PhFolder
            ></span>
            <span>{{ folderOption.label }}</span>
          </span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
@import "./../../../styles/sidebar/workspaces/workspaces-items.css";
</style>
