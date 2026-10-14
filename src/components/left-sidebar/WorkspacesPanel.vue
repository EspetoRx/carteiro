<!-- src/components/sidebar/WorkspacesPanel.vue -->
<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { Workspace, SavedRequest, Folder } from "../../types/sidebar";
import type { HttpMethod } from "../../types/http";
import type { ProtocolType } from "../../types/protocol";
import type { Tab } from "../../types/tab";
import WorkspaceFolder from "./workspaces/WorkspaceFolder.vue";
import WorkspaceItem from "./workspaces/WorkspaceItem.vue";
import WorkspaceModals from "./workspaces/WorkspaceModals.vue";
import WorkspaceDeleteModal from "./../modals/WorkspaceDeleteModal.vue";
import AlertModal from "./../modals/AlertModal.vue";
import { useWorkspaceActions } from "../../composables/useWorkspaceActions";
import { useI18n } from "../../i18n";
import { join } from "@tauri-apps/api/path";
import { exists, readTextFile } from "@tauri-apps/plugin-fs";
import {
  PhFolder,
  PhPlus,
  PhLightning,
  PhFiles,
  PhClipboard,
  PhFileText,
} from "@phosphor-icons/vue";

const { t } = useI18n();
import { VueDraggableNext as Draggable } from "vue-draggable-next";

type SiblingEntry =
  | { kind: "folder"; folder: Folder }
  | { kind: "request"; request: SavedRequest };

const props = defineProps<{
  workspaces: Workspace[];
  activeWorkspaceId: string;
  hasGitRepository: boolean;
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
  (
    e: "open-markdown-file",
    payload: {
      workspaceId: string;
      rootPath: string;
      fileName: string;
      contents: string;
    },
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
  showNewFolderInput,
  newFolderName,
  folderToDelete,
  requestToDelete,
  workspaceToDelete,
  promptDeleteWorkspace,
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
    props.workspaces.find((w) => w.id === props.activeWorkspaceId) ||
    props.workspaces[0]
  );
});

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

  const siblingRequests = ws.requests.filter(
    (request) => request.folderId === payload.parentId,
  );
  const sourceIndex = siblingRequests.findIndex(
    (request) => request.id === payload.requestId,
  );
  const targetIndex = siblingRequests.findIndex(
    (request) => request.id === payload.targetId,
  );

  if (sourceIndex < 0 || targetIndex < 0) return;

  const [movedRequest] = siblingRequests.splice(sourceIndex, 1);
  const insertAt =
    payload.position === "before" ? targetIndex : targetIndex + 1;
  siblingRequests.splice(insertAt, 0, movedRequest);

  const remainingRequests = ws.requests.filter(
    (request) => request.folderId !== payload.parentId,
  );
  ws.requests = [...remainingRequests, ...siblingRequests];
}

const rootEntries = computed(() => getOrderedSiblingEntries(null));
const readmePath = computed(() => {
  const workspace = currentWorkspace.value;
  return props.hasGitRepository &&
    workspace?.projectPathSelected &&
    workspace.projectInitialized &&
    workspace.projectPath
    ? workspace.projectPath
    : "";
});
const isReadmeAvailable = ref(false);
let readmeCheckId = 0;

watch(
  readmePath,
  async (path) => {
    const checkId = ++readmeCheckId;
    isReadmeAvailable.value = false;
    if (!path) return;
    try {
      const isAvailable = await exists(
        await join(path, "CARTEIRO-README.md"),
      );
      if (checkId === readmeCheckId) isReadmeAvailable.value = isAvailable;
    } catch (error) {
      console.error("Unable to check whether the workspace README exists.", error);
    }
  },
  { immediate: true },
);

async function openWorkspaceReadme() {
  const workspace = currentWorkspace.value;
  if (!readmePath.value || !workspace) return;
  try {
    const fileName = "CARTEIRO-README.md";
    const contents = await readTextFile(await join(readmePath.value, fileName));
    emit("open-markdown-file", {
      workspaceId: workspace.id,
      rootPath: readmePath.value,
      fileName,
      contents,
    });
  } catch (error) {
    console.error("Unable to open workspace README.", error);
    alert(`Unable to open workspace README: ${String(error)}`);
  }
}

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
          ><PhFiles :size="20"></PhFiles>{{ t("collection.title") }}</span
        ></span
      >
      <div class="action-buttons">
        <button
          class="action-btn"
          :title="t('collection.newFolder')"
          @click="handleCreateRootFolder"
        >
          <span class="linha-alinhada">
            <PhFolder :size="18" weight="regular"></PhFolder
            ><PhPlus :size="14" weight="regular"></PhPlus>
          </span>
        </button>
        <button
          class="action-btn"
          :title="t('collection.newRequest')"
          @click="handleCreateRootRequest"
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

    <WorkspaceDeleteModal
      :is-open="Boolean(workspaceToDelete)"
      :workspace="workspaceToDelete"
      @close="cancelDeleteWorkspace"
      @confirm="confirmDeleteWorkspace"
    />

    <AlertModal
      :is-open="isAlertModalOpen"
      title="Cannot Delete Workspace"
      :message="alertMessage"
      @close="isAlertModalOpen = false"
    />

    <div class="workspace-tree" v-if="currentWorkspace">
      <div v-if="rootEntries.length === 0 && !isReadmeAvailable" class="collection-empty-state">
        {{ t("collection.empty") }}
      </div>
      <template v-if="isReadmeAvailable">
        <button
          class="workspace-readme-item"
          type="button"
          @click="openWorkspaceReadme"
        >
          <PhFileText :size="18" />
          <span>CARTEIRO-README.md</span>
        </button>
        <div class="workspace-readme-divider" role="separator"></div>
      </template>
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

<style scoped>
@import "./../../styles/sidebar/workspaces/workspaces-panel.css";

.workspace-readme-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 30px;
  padding: 4px 8px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--text-primary);
  font: inherit;
  font-size: 15px;
  text-align: left;
  cursor: pointer;
}

.workspace-readme-item:hover {
  background: var(--surface-secondary);
}

.workspace-readme-divider {
  height: 1px;
  margin: 5px 8px 7px;
  background: var(--border-color);
  flex: 0 0 auto;
}

.workspace-readme-item span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
