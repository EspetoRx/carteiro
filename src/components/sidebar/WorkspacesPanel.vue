<script setup lang="ts">
import { ref, computed } from "vue";
import type { Workspace, SavedRequest } from "../../types/sidebar";
import type { HttpMethod } from "../../types/http";
import type { Tab } from "../../types/tab";
import WorkspaceSelector from "./../workspaces/WorkspaceSelector.vue";
import WorkspaceFolder from "./../workspaces/WorkspaceFolder.vue";
import WorkspaceItem from "./../workspaces/WorkspaceItem.vue";

const props = defineProps<{
  workspaces: Workspace[];
  activeWorkspaceId: string;
  tabs: Tab[]; // Recebe as abas abertas
}>();

const emit = defineEmits<{
  (e: "select-workspace", id: string): void;
  (e: "create-workspace", name: string): void;
  (e: "delete-workspace", id: string): void;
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
    },
  ): void;
  (e: "open-request", req: SavedRequest): void;
  (
    e: "delete-request",
    payload: { workspaceId: string; requestId: string },
  ): void;
}>();

// Lista mapeada com os IDs de todas as requisições que possuem aba aberta
const openRequestIds = computed(() => {
  return props.tabs
    .map((t) => t.savedRequestId)
    .filter((id): id is string => Boolean(id));
});

// Estados para controle do formulário inline de criação na raiz
const showNewRequestInput = ref(false);
const newRequestName = ref("Nova Requisição");
const newRequestMethod = ref<HttpMethod>("GET");

const currentWorkspace = computed(() => {
  return (
    props.workspaces.find((w) => w.id === props.activeWorkspaceId) ||
    props.workspaces[0]
  );
});

function handleCreateRootRequest() {
  showNewRequestInput.value = true;
  newRequestName.value = "Nova Requisição";
  newRequestMethod.value = "GET";
}

function confirmCreateRootRequest() {
  const nameTrimmed = newRequestName.value.trim();
  if (!nameTrimmed) return;

  emit("create-request", {
    workspaceId: props.activeWorkspaceId,
    folderId: null,
    name: nameTrimmed,
    method: newRequestMethod.value,
  });

  cancelCreateRootRequest();
}

function cancelCreateRootRequest() {
  showNewRequestInput.value = false;
  newRequestName.value = "";
}

function handleCreateRootFolder() {
  const name = prompt("Nome da pasta:");
  if (name) {
    emit("create-folder", {
      workspaceId: props.activeWorkspaceId,
      parentId: null,
      name: name.trim(),
    });
  }
}

function handleCreateSubfolder(parentId: string | null) {
  if (!parentId) return;
  const name = prompt("Nome da subpasta:");
  if (name) {
    emit("create-folder", {
      workspaceId: props.activeWorkspaceId,
      parentId,
      name: name.trim(),
    });
  }
}

function handleCreateFolderRequest(folderId: string | null) {
  if (!folderId) return;
  const reqName = prompt("Nome da requisição:", "Nova Requisição");
  if (reqName) {
    emit("create-request", {
      workspaceId: props.activeWorkspaceId,
      folderId,
      name: reqName.trim(),
      method: "GET",
    });
  }
}

function getRootFolders(ws: Workspace) {
  return ws.folders.filter((f) => !f.parentId);
}

function getRootRequests(ws: Workspace) {
  return ws.requests.filter((r) => !r.folderId);
}
</script>

<template>
  <div class="workspaces-panel">
    <!-- Seletor de Workspace no topo -->
    <WorkspaceSelector
      :workspaces="workspaces"
      :active-workspace-id="activeWorkspaceId"
      @select-workspace="emit('select-workspace', $event)"
      @create-workspace="emit('create-workspace', $event)"
      @delete-workspace="emit('delete-workspace', $event)"
    />

    <!-- Ações Rápidas na Raiz (Nova Pasta / Nova Requisição) -->
    <div class="workspace-actions-bar">
      <span class="panel-title">Collection</span>
      <div class="action-buttons">
        <button
          class="action-btn"
          title="Nova Pasta na Raiz"
          @click="handleCreateRootFolder"
        >
          📁+
        </button>
        <button
          class="action-btn"
          title="Nova Requisição na Raiz"
          @click="handleCreateRootRequest"
        >
          ⚡+
        </button>
      </div>
    </div>

    <!-- Formulário Inline para Nova Requisição na Raiz -->
    <div v-if="showNewRequestInput" class="inline-create-box">
      <div class="inline-create-row">
        <select v-model="newRequestMethod" class="method-select">
          <option value="GET">GET</option>
          <option value="POST">POST</option>
          <option value="PUT">PUT</option>
          <option value="DELETE">DELETE</option>
          <option value="PATCH">PATCH</option>
        </select>
        <input
          type="text"
          v-model="newRequestName"
          placeholder="Nome da requisição"
          class="name-input"
          @keyup.enter="confirmCreateRootRequest"
          @keyup.esc="cancelCreateRootRequest"
          autofocus
        />
      </div>
      <div class="inline-create-actions">
        <button class="btn-confirm" @click="confirmCreateRootRequest">
          Create
        </button>
        <button class="btn-cancel" @click="cancelCreateRootRequest">
          Cancel
        </button>
      </div>
    </div>

    <!-- Lista de Pastas e Requisições da Raiz -->
    <div class="workspace-tree" v-if="currentWorkspace">
      <!-- Pastas Raiz -->
      <WorkspaceFolder
        v-for="folder in getRootFolders(currentWorkspace)"
        :key="folder.id"
        :folder="folder"
        :workspace="currentWorkspace"
        :open-request-ids="openRequestIds"
        @create-folder="handleCreateSubfolder($event)"
        @delete-folder="
          emit('delete-folder', {
            workspaceId: activeWorkspaceId,
            folderId: $event.folderId,
          })
        "
        @create-request="handleCreateFolderRequest($event)"
        @open-request="emit('open-request', $event)"
        @delete-request="
          emit('delete-request', {
            workspaceId: activeWorkspaceId,
            requestId: $event.requestId,
          })
        "
      />

      <!-- Requisições Diretas na Raiz -->
      <WorkspaceItem
        v-for="req in getRootRequests(currentWorkspace)"
        :key="req.id"
        :request="req"
        :is-root="true"
        :is-open="openRequestIds.includes(req.id)"
        @open-request="emit('open-request', $event)"
        @delete-request="
          emit('delete-request', {
            workspaceId: activeWorkspaceId,
            requestId: $event.requestId,
          })
        "
      />

      <div
        v-if="
          getRootFolders(currentWorkspace).length === 0 &&
          getRootRequests(currentWorkspace).length === 0 &&
          !showNewRequestInput
        "
        class="empty-workspace"
      >
        No HTTP requests or folders in the root. Click ⚡+ above to create one.
      </div>
    </div>
  </div>
</template>

<style scoped>
.workspaces-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: #252526;
  color: #ccc;
}

.workspace-actions-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid var(--border-color, #3c3c3c);
  font-size: 11px;
  text-transform: uppercase;
  color: var(--text-muted, #aaa);
}

.action-buttons {
  display: flex;
  gap: 4px;
}

.action-btn {
  background: transparent;
  border: none;
  color: var(--text-muted, #aaa);
  cursor: pointer;
  font-size: 13px;
  padding: 2px 6px;
  border-radius: 3px;
}

.action-btn:hover {
  background-color: rgba(255, 255, 255, 0.05);
  color: #fff;
}

.inline-create-box {
  padding: 8px 10px;
  background-color: #2d2d2d;
  border-bottom: 1px solid var(--border-color, #3c3c3c);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.inline-create-row {
  display: flex;
  gap: 4px;
}

.method-select {
  background-color: #3c3c3c;
  color: #fff;
  border: 1px solid #555;
  border-radius: 3px;
  padding: 2px 4px;
  font-size: 11px;
}

.name-input {
  flex: 1;
  background-color: #1e1e1e;
  color: #fff;
  border: 1px solid #555;
  border-radius: 3px;
  padding: 3px 6px;
  font-size: 12px;
}

.inline-create-actions {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
}

.btn-confirm,
.btn-cancel {
  background-color: #3c3c3c;
  color: #fff;
  border: none;
  border-radius: 3px;
  padding: 2px 8px;
  font-size: 11px;
  cursor: pointer;
}

.btn-confirm:hover {
  background-color: #0e639c;
}

.btn-cancel:hover {
  background-color: #555;
}

.workspace-tree {
  flex: 1;
  overflow-y: auto;
  padding: 4px 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.empty-workspace {
  padding: 24px 12px;
  text-align: center;
  font-size: 12px;
  color: var(--text-muted, #aaa);
  line-height: 1.4;
}
</style>
