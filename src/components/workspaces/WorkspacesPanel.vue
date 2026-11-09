<!-- src/components/sidebar/WorkspacesPanel.vue -->
<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { isTauri } from "@tauri-apps/api/core";
import type { Workspace, SavedRequest } from "../../types/workspaces/workspace";
import type { HttpMethod } from "../../types/requests/http";
import type { ProtocolType } from "../../types/requests/protocol";
import type { Tab } from "../../types/app/tab";
import WorkspaceFolder from "./WorkspaceFolder.vue";
import WorkspaceItem from "./WorkspaceItem.vue";
import WorkspaceModals from "./WorkspaceModals.vue";
import WebWorkspaceTools from "./WebWorkspaceTools.vue";
import { useWorkspaceActions } from "../../composables/workspaces/useWorkspaceActions";
import {
  useWorkspaceTreeOrdering,
  type WorkspaceTreeDragEndEvent,
} from "../../composables/workspaces/useWorkspaceTreeOrdering";
import { useWorkspaceFolderExpansion } from "../../composables/workspaces/useWorkspaceFolderExpansion";
import { useI18n } from "../../i18n";
import { useTreeKeyboard } from "../../composables/common/useTreeKeyboard";
import {
  PhFolder,
  PhPlus,
  PhLightning,
  PhFolderOpen,
  PhClipboard,
} from "@phosphor-icons/vue";

const { t } = useI18n();
const isDesktop = isTauri();
import { VueDraggableNext as Draggable } from "vue-draggable-next";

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
  (e: "import-workspace-file"): void;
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

const selectedRequestId = ref<string | null>(props.initialRequestId || null);
const navigationRoot = ref<HTMLElement | null>(null);
useTreeKeyboard(navigationRoot);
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

const {
  rootEntries,
  entryId,
  getOrderedSiblingEntries,
  handleDragEnd,
  handleReorderRequest,
  moveRequestToFolder,
} = useWorkspaceTreeOrdering(currentWorkspace);

const { expandedFolderIds, handleToggleExpand } = useWorkspaceFolderExpansion({
  currentWorkspace,
  activeRequestId: () => props.activeRequestId,
  initialRequestId: () => props.initialRequestId,
});

function copyRequest(request: SavedRequest) {
  copiedRequest.value = JSON.parse(JSON.stringify(request));
}

// Sortable move o DOM sozinho; reverte e aplica a mudança no estado para o Vue re-renderizar.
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
  <div ref="navigationRoot" class="workspaces-panel">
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

    <WebWorkspaceTools
      v-if="!isDesktop"
      :has-active-workspace="Boolean(currentWorkspace)"
      @import-file="emit('import-workspace-file')"
      @export="emit('export-workspace')"
      @recover="emit('import-workspace', $event)"
    />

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

    <div v-if="!currentWorkspace" class="collection-empty-state" role="status">
      {{ t("collection.noWorkspace") }}
    </div>

    <div class="workspace-tree" v-if="currentWorkspace" role="tree" :aria-label="t('collection.title')">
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
              @drag-end="handleDragEnd($event as WorkspaceTreeDragEndEvent)"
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
