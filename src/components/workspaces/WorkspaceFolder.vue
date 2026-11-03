<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type {
  Workspace,
  Folder,
  SavedRequest,
} from "../../types/workspaces/workspace";
import WorkspaceItem from "./WorkspaceItem.vue";
import { VueDraggableNext as Draggable } from "vue-draggable-next";
import {
  PhCaretDown,
  PhCaretRight,
  PhClipboard,
  PhFolder,
  PhFolderOpen,
  PhLightning,
  PhTrash,
  PhPlus,
} from "@phosphor-icons/vue";
import { useI18n } from "../../i18n";
import { useContextMenuDismissal } from "../../composables/common/useContextMenuDismissal";

type SiblingEntry =
  | { kind: "folder"; folder: Folder }
  | { kind: "request"; request: SavedRequest };

const props = defineProps<{
  folder: Folder;
  workspace: Workspace;
  openRequestIds: string[];
  parentId?: string | null;
  canPasteRequest?: boolean;
  activeRequestId?: string | null;
  expandedFolderIds?: string[];
}>();
const { t } = useI18n();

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
  (e: "drag-end", evt: unknown): void;
  (e: "toggle-expand", payload: { folderId: string }): void;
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

const siblingEntries = computed<SiblingEntry[]>(() =>
  getOrderedSiblingEntries(),
);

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

useContextMenuDismissal({
  isOpen: () => contextMenu.value !== null,
  close: closeContextMenu,
  menuSelector: ".collection-context-menu",
});
</script>

<template>
  <div class="folder-container">
    <div
      class="folder-header"
      :id="`collection-folder-${folder.id}`"
      role="treeitem" tabindex="-1" :aria-label="folder.name" :aria-expanded="isExpanded"
      :aria-owns="isExpanded ? `collection-children-${folder.id}` : undefined"
      :data-tree-id="folder.id" :data-tree-parent="parentId ?? ''"
      @click="toggle"
      @contextmenu.prevent="openContextMenu($event)"
    >
      <span class="linha-alinhada">
        <span class="folder-arrow" v-if="!isExpanded"
          ><PhCaretRight :size="18"></PhCaretRight
        ></span>
        <span class="folder-arrow" v-else
          ><PhCaretDown :size="18"></PhCaretDown
        ></span>
        <span class="folder-icon" v-if="!isExpanded"
          ><PhFolder :size="18"></PhFolder
        ></span>
        <span class="folder-icon" v-else
          ><PhFolderOpen :size="18"></PhFolderOpen
        ></span>
      </span>
      <span class="folder-name" :title="folder.name">{{ folder.name }}</span>
      <div class="folder-actions" @click.stop>
        <button
          class="tiny-btn"
          title="New Subfolder"
          @click="emit('create-folder', folder.id)"
        >
          <span class="linha-alinhada-3">
            <PhFolder :size="14"></PhFolder><PhPlus :size="12" aria-hidden="true" /></span
          >
        </button>
        <button
          class="tiny-btn"
          title="New Request"
          @click="emit('create-request', folder.id)"
        >
          <span class="linha-alinhada-3">
            <PhLightning :size="14"></PhLightning><PhPlus :size="12" aria-hidden="true" /></span
          >
        </button>
        <button
          class="tiny-btn danger"
          title="Delete Folder"
          @click="
            emit('delete-folder', { folderId: folder.id, name: folder.name })
          "
        >
          <PhTrash :size="14" aria-hidden="true" />
        </button>
      </div>
    </div>

    <div v-if="isExpanded" class="folder-content" role="group" :id="`collection-children-${folder.id}`">
      <Draggable
        class="folder-draggable-list"
        :data-parent-id="folder.id"
        :animation="150"
        ghost-class="tree-item--ghost"
        chosen-class="tree-item--chosen"
        drag-class="tree-item--dragging"
        :fallback-on-body="true"
        :force-fallback="true"
        :fallback-tolerance="3"
        :group="{ name: 'workspace-collection', pull: true, put: true }"
        @end="emit('drag-end', $event)"
      >
        <div
          v-for="(entry, index) in siblingEntries"
          :key="entry.kind === 'folder' ? entry.folder.id : entry.request.id"
          class="tree-item-wrapper"
          :data-entry-kind="entry.kind"
          :data-entry-id="
            entry.kind === 'folder' ? entry.folder.id : entry.request.id
          "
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
            @drag-end="emit('drag-end', $event)"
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

  <Teleport to="body">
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
          <span class="context-menu-icon" aria-hidden="true"
            ><PhTrash :size="14"></PhTrash
          ></span>
          <span>Delete folder</span>
        </span>
      </button>
      <button
        class="context-menu-item"
        id="create-subfolder-action"
        @click="
          emit('create-folder', folder.id);
          closeContextMenu();
        "
      >
        <span class="context-menu-label">
          <span class="context-menu-icon" aria-hidden="true"
            ><PhFolder :size="14"></PhFolder
          ></span>
          <span>{{ t("collection.createSubfolder") }}</span>
        </span>
      </button>
      <button
        class="context-menu-item"
        id="create-request-context-action"
        @click="
          emit('create-request', folder.id);
          closeContextMenu();
        "
      >
        <span class="context-menu-label">
          <span class="context-menu-icon" aria-hidden="true"
            ><PhLightning :size="14"></PhLightning
          ></span>
          <span>{{ t("collection.createRequest") }}</span>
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
          <span class="context-menu-icon" aria-hidden="true"
            ><PhClipboard :size="18"></PhClipboard
          ></span>
          <span>Paste request here</span>
        </span>
      </button>
    </div>
  </Teleport>
</template>

<style scoped src="../../styles/workspaces/workspaces-folder.css"></style>
