<!-- src/components/sidebar/WorkspacesPanel.vue -->
<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { Workspace, SavedRequest, Folder } from "../../types/workspaces/workspace";
import type { HttpMethod } from "../../types/requests/http";
import type { ProtocolType } from "../../types/requests/protocol";
import type { Tab } from "../../types/app/tab";
import WorkspaceFolder from "./WorkspaceFolder.vue";
import WorkspaceItem from "./WorkspaceItem.vue";
import WorkspaceModals from "./WorkspaceModals.vue";
import BaseModal from "../common/BaseModal.vue";
import { useWorkspaceActions } from "../../composables/workspaces/useWorkspaceActions";
import { useI18n } from "../../i18n";
import {
  PhFolder,
  PhPlus,
  PhLightning,
  PhFolderOpen,
  PhClipboard,
} from "@phosphor-icons/vue";

const { t } = useI18n();
import { VueDraggableNext as Draggable } from "vue-draggable-next";

type SiblingEntry =
  | { kind: "folder"; folder: Folder }
  | { kind: "request"; request: SavedRequest };

const props = defineProps<{
  workspaces: Workspace[];
  activeWorkspaceId: string;
  tabs: Tab[];
  initialRequestId?: string;
  activeRequestId?: string;
  openRequestIds?: string[];
}>();

const emit = defineEmits<{
  (e: "select-workspace", id: string): void;
  (e: "create-workspace"): void;
  (e: "delete-workspace", id: string): void;
  (
    e: "import-workspace",
    workspace: Workspace,
    sourceFile?: { path: string; autoSave: boolean },
  ): void;
  (e: "export-workspace"): void;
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
      protocol?: ProtocolType;
    },
  ): void;
  (e: "open-request", req: SavedRequest): void;
  (
    e: "delete-request",
    payload: { workspaceId: string; requestId: string },
  ): void;
  (
    e: "move-request-to-folder",
    payload: { requestId: string; folderId: string | null },
  ): void;
}>();

const isAlertModalOpen = ref(false);
const alertMessage = ref("");
const selectedRequestId = ref<string | null>(props.initialRequestId || null);
const copiedRequest = ref<SavedRequest | null>(null);

const {
  showNewRequestInput,
  newRequestName,
  newRequestMethod,
  newRequestProtocol,
  pendingFolderId,
  showNewFolderInput,
  newFolderName,
  pendingParentId,
  folderToDelete,
  requestToDelete,
  workspaceToDelete,
  confirmDeleteWorkspace,
  cancelDeleteWorkspace,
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
    props.workspaces.find((w) => w.id === props.activeWorkspaceId)
  );
});

const newRequestFolderName = computed(() =>
  currentWorkspace.value?.folders.find((folder) => folder.id === pendingFolderId.value)?.name ?? null,
);
const newFolderParentName = computed(() =>
  currentWorkspace.value?.folders.find((folder) => folder.id === pendingParentId.value)?.name ?? null,
);

// Estado reativo persistente para guardar quais pastas estão abertas por ID
const manualExpandedFolderIds = ref<string[]>([]);

// Monitora se o usuário clicar em um arquivo vindo de fora e abre as pastas pai dele automaticamente
watch(
  () => [props.activeRequestId, props.initialRequestId],
  () => {
    const ws = currentWorkspace.value;
    const targetId = props.activeRequestId || props.initialRequestId;
    if (!ws || !targetId) return;

    const targetReq = ws.requests.find((r) => r.id === targetId);
    if (!targetReq || !targetReq.folderId) return;

    let currentParentId: string | null | undefined = targetReq.folderId;
    while (currentParentId) {
      if (!manualExpandedFolderIds.value.includes(currentParentId)) {
        manualExpandedFolderIds.value.push(currentParentId);
      }
      const folder = ws.folders.find((f) => f.id === currentParentId);
      currentParentId = folder ? folder.parentId : null;
    }
  },
  { immediate: true },
);

// A computed apenas expõe a referência limpa para o template
const expandedFolderIds = computed(() => manualExpandedFolderIds.value);

// Função corrigida com tipagem flexível (aceita string crua ou o objeto emitido pelo filho)
function handleToggleExpand(payload: string | { folderId: string } | null) {
  if (!payload) return;

  // Extrai o ID da pasta seja do objeto payload ou se ele já for a string crua
  const id =
    typeof payload === "object" && "folderId" in payload
      ? payload.folderId
      : payload;

  const index = manualExpandedFolderIds.value.indexOf(id);
  if (index > -1) {
    manualExpandedFolderIds.value.splice(index, 1);
  } else {
    manualExpandedFolderIds.value.push(id);
  }
}

function copyRequest(request: SavedRequest) {
  copiedRequest.value = JSON.parse(JSON.stringify(request));
}

function getOrderedSiblingEntries(parentId: string | null) {
  const ws = currentWorkspace.value;
  if (!ws) {
    return [] as SiblingEntry[];
  }

  const folders = ws.folders.filter((folder) => folder.parentId === parentId);
  const requests = ws.requests.filter(
    (request) => request.folderId === parentId,
  );

  return [
    ...folders.map((folder) => ({ kind: "folder" as const, folder })),
    ...requests.map((request) => ({ kind: "request" as const, request })),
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

function handleReorderRequest(payload: {
  requestId: string;
  targetId: string;
  position: "before" | "after";
  parentId: string | null;
}) {
  const ws = currentWorkspace.value;
  if (!ws) return;

  const siblingEntries = getOrderedSiblingEntries(payload.parentId);
  const sourceIndex = siblingEntries.findIndex(
    (entry) => entryId(entry) === payload.requestId,
  );
  if (sourceIndex < 0) return;

  const [movedEntry] = siblingEntries.splice(sourceIndex, 1);
  const targetIndex = siblingEntries.findIndex(
    (entry) => entryId(entry) === payload.targetId,
  );
  if (targetIndex < 0) return;

  siblingEntries.splice(
    payload.position === "before" ? targetIndex : targetIndex + 1,
    0,
    movedEntry,
  );
  applyOrder(siblingEntries);
  ws.folders = [...ws.folders];
  ws.requests = [...ws.requests];
}

const rootEntries = computed(() => getOrderedSiblingEntries(null));
function entryId(entry: SiblingEntry) {
  return entry.kind === "folder" ? entry.folder.id : entry.request.id;
}

// Sortable move o DOM sozinho; reverte e aplica a mudança no estado para o Vue re-renderizar.
type DragEndEvent = {
  item: HTMLElement;
  from: HTMLElement;
  to: HTMLElement;
  oldIndex?: number;
  newIndex?: number;
};

function handleDragEnd(evt: DragEndEvent) {
  const { item, from, to, oldIndex, newIndex } = evt;
  if (oldIndex == null || newIndex == null) return;

  if (item.parentNode) item.parentNode.removeChild(item);
  from.insertBefore(item, from.children[oldIndex] ?? null);

  const ws = currentWorkspace.value;
  if (!ws) return;
  if (from === to && oldIndex === newIndex) return;

  const kind = item.dataset.entryKind;
  const id = item.dataset.entryId;
  if (!id) return;
  const fromParent = from.dataset.parentId || null;
  const toParent = to.dataset.parentId || null;

  let moved: SiblingEntry | undefined;
  if (kind === "folder") {
    if (toParent && (toParent === id || isDescendantFolder(id, toParent))) {
      return;
    }
    const folder = ws.folders.find((f) => f.id === id);
    if (folder) moved = { kind: "folder", folder };
  } else {
    const request = ws.requests.find((r) => r.id === id);
    if (request) moved = { kind: "request", request };
  }
  if (!moved) return;

  if (moved.kind === "folder") moved.folder.parentId = toParent;
  else moved.request.folderId = toParent;

  const destination = getOrderedSiblingEntries(toParent).filter(
    (entry) => entryId(entry) !== id,
  );
  destination.splice(Math.min(newIndex, destination.length), 0, moved);
  applyOrder(destination);

  if (fromParent !== toParent) {
    applyOrder(getOrderedSiblingEntries(fromParent));
  }

  ws.folders = [...ws.folders];
  ws.requests = [...ws.requests];
}

function applyOrder(entries: SiblingEntry[]) {
  entries.forEach((entry, index) => {
    if (entry.kind === "folder") entry.folder.order = index;
    else entry.request.order = index;
  });
}

function isDescendantFolder(folderId: string, possibleParentId: string) {
  let currentParentId = possibleParentId;
  const visited = new Set<string>();

  while (currentParentId && !visited.has(currentParentId)) {
    if (currentParentId === folderId) return true;
    visited.add(currentParentId);
    currentParentId =
      currentWorkspace.value?.folders.find(
        (folder) => folder.id === currentParentId,
      )?.parentId ?? "";
  }

  return false;
}

function moveRequestToFolder(requestId: string, folderId: string | null) {
  const ws = currentWorkspace.value;
  if (!ws) return;

  const request = ws.requests.find((item) => item.id === requestId);
  if (!request) return;

  const remainingRequests = ws.requests.filter((item) => item.id !== requestId);
  request.folderId = folderId;

  const requestsInDestination = remainingRequests.filter(
    (item) => item.folderId === folderId,
  );
  const otherRequests = remainingRequests.filter(
    (item) => item.folderId !== folderId,
  );

  ws.requests = [...otherRequests, ...requestsInDestination, request];
}

function pasteRequest(folderId: string | null) {
  const ws = currentWorkspace.value;
  const source = copiedRequest.value;
  if (!ws || !source) return;

  const existingNames = new Set(ws.requests.map((request) => request.name));
  const baseName = source.name || "Request";
  let name = `${baseName} Copy`;
  let suffix = 2;
  while (existingNames.has(name)) {
    name = `${baseName} Copy ${suffix}`;
    suffix += 1;
  }

  const pastedRequest: SavedRequest = {
    ...JSON.parse(JSON.stringify(source)),
    id: `req-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
    name,
    folderId,
    order: getOrderedSiblingEntries(folderId).length,
  };
  ws.requests = [...ws.requests, pastedRequest];
}

watch(
  () => [props.activeWorkspaceId, props.initialRequestId],
  ([, newRequestId]) => {
    selectedRequestId.value = newRequestId || null;
  },
);
</script>

<template>
  <div class="workspaces-panel">
    <div class="workspace-actions-bar">
      <span class="panel-title"
        ><span class="linha-alinhada text-title"
          ><PhFolderOpen :size="20" weight="bold"></PhFolderOpen>{{ t("collection.title") }}</span
        ></span
      >
      <div class="action-buttons">
        <button
          class="action-btn"
          id="create-root-folder"
          :disabled="!currentWorkspace"
          :title="t('collection.newFolder')"
          :aria-label="t('collection.newFolder')"
          @click="handleCreateRootFolder"
        >
          <span class="linha-alinhada">
            <PhFolder :size="18" weight="regular"></PhFolder
            ><PhPlus :size="14" weight="regular"></PhPlus>
          </span>
        </button>
        <button
          class="action-btn"
          :disabled="!currentWorkspace"
          :title="t('collection.newRequest')"
          :aria-label="t('collection.newRequest')"
          @click="handleCreateRootRequest()"
        >
          <span class="linha-alinhada">
            <PhLightning :size="18" weight="regular"></PhLightning>
            <PhPlus :size="14" weight="regular"></PhPlus
          ></span>
        </button>
        <button
          v-if="copiedRequest"
          class="action-btn"
          :title="t('collection.paste')"
          :aria-label="t('collection.paste')"
          @click="pasteRequest(null)"
        >
          <PhClipboard :size="18"></PhClipboard>
        </button>
      </div>
    </div>

    <WorkspaceModals
      :folder-to-delete="folderToDelete"
      :request-to-delete="requestToDelete"
      :show-new-request-input="showNewRequestInput"
      :show-new-folder-input="showNewFolderInput"
      :new-request-folder-name="newRequestFolderName"
      :new-folder-parent-name="newFolderParentName"
      v-model:new-request-method="newRequestMethod"
      v-model:new-request-protocol="newRequestProtocol"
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

    <BaseModal
      v-if="workspaceToDelete"
      :spec="{
        kind: 'confirmation',
        open: true,
        title: t('modal.deleteWorkspace'),
        description: t('modal.deleteWorkspaceMessage', { name: workspaceToDelete.name }),
        confirmLabel: t('common.delete'),
        cancelLabel: t('common.cancel'),
        danger: true,
        dialogClass: 'delete-confirm-box',
      }"
      @close="cancelDeleteWorkspace"
      @confirm="confirmDeleteWorkspace"
    />

    <BaseModal
      v-if="isAlertModalOpen"
      :spec="{
        kind: 'confirmation',
        open: true,
        title: 'Cannot Delete Workspace',
        description: alertMessage,
        confirmLabel: 'OK',
        dialogClass: 'delete-confirm-box',
      }"
      @close="isAlertModalOpen = false"
      @confirm="isAlertModalOpen = false"
    />

    <div v-if="!currentWorkspace" class="collection-empty-state" role="status">
      {{ t("collection.noWorkspace") }}
    </div>

    <div class="workspace-tree" v-if="currentWorkspace">
      <div v-if="rootEntries.length === 0" class="collection-empty-state">
        {{ t("collection.empty") }}
      </div>
      <Draggable
        class="draggable-list"
        data-parent-id=""
        :animation="150"
        ghost-class="tree-item--ghost"
        chosen-class="tree-item--chosen"
        drag-class="tree-item--dragging"
        :fallback-on-body="true"
        :force-fallback="true"
        :fallback-tolerance="3"
        :group="{ name: 'workspace-collection', pull: true, put: true }"
        @end="handleDragEnd"
      >
        <div
          v-for="entry in rootEntries"
          :key="entryId(entry)"
          class="tree-item-wrapper"
          :data-entry-kind="entry.kind"
          :data-entry-id="entryId(entry)"
        >
          <template v-if="entry.kind === 'folder'">
            <WorkspaceFolder
              :folder="entry.folder"
              :workspace="currentWorkspace"
              :open-request-ids="openRequestIds"
              :parent-id="null"
              :active-request-id="
                selectedRequestId || activeRequestId || initialRequestId
              "
              :expanded-folder-ids="expandedFolderIds"
              @create-folder="handleCreateSubfolder($event)"
              @delete-folder="
                promptDeleteFolder({ id: $event.folderId, name: $event.name })
              "
              @create-request="handleCreateFolderRequest($event)"
              @open-request="emit('open-request', $event)"
              @delete-request="
                promptDeleteRequest({ id: $event.requestId, name: $event.name })
              "
              @move-request-to-folder="
                moveRequestToFolder($event.requestId, $event.folderId)
              "
              @reorder-request="handleReorderRequest"
              @drag-end="handleDragEnd($event as DragEndEvent)"
              :can-paste-request="Boolean(copiedRequest)"
              @copy-request="copyRequest"
              @paste-request="pasteRequest"
              @toggle-expand="handleToggleExpand($event)"
            />
          </template>

          <template v-else>
            <WorkspaceItem
              :request="entry.request"
              :workspace="currentWorkspace"
              :is-root="true"
              :parent-id="null"
              :active-request-id="
                selectedRequestId || activeRequestId || initialRequestId
              "
              :request-index="
                getOrderedSiblingEntries(null).findIndex(
                  (item) =>
                    (item.kind === 'folder'
                      ? item.folder.id
                      : item.request.id) === entry.request.id,
                )
              "
              :request-count="getOrderedSiblingEntries(null).length"
              :is-open="openRequestIds.includes(entry.request.id)"
              @open-request="emit('open-request', $event)"
              @delete-request="
                promptDeleteRequest({ id: $event.requestId, name: $event.name })
              "
              @move-request-to-folder="
                moveRequestToFolder($event.requestId, $event.folderId)
              "
              @reorder-request="handleReorderRequest"
              :can-paste-request="Boolean(copiedRequest)"
              @copy-request="copyRequest"
              @paste-request="pasteRequest"
            />
          </template>
        </div>
      </Draggable>
    </div>
  </div>
</template>

<style scoped src="../../styles/workspaces/workspaces-panel.css"></style>
