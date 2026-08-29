<script setup lang="ts">
import { ref, computed, nextTick } from "vue";
import type { Workspace, Folder, SavedRequest } from "../../types/sidebar";

const props = defineProps<{
  workspaces: Workspace[];
  activeWorkspaceId: string;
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
  (e: "open-request", req: SavedRequest): void;
  (
    e: "delete-request",
    payload: { workspaceId: string; requestId: string },
  ): void;
}>();

// Estado de expansão das pastas
const expandedFolders = ref<Record<string, boolean>>({});

// Estado de criação de novo Workspace
const isCreatingWorkspace = ref(false);
const newWorkspaceName = ref("");
const nameInputRef = ref<HTMLInputElement | null>(null);

// Validação de nome duplicado (case-insensitive)
const isDuplicateName = computed(() => {
  const name = newWorkspaceName.value.trim().toLowerCase();
  if (!name) return false;
  return props.workspaces.some((w) => w.name.trim().toLowerCase() === name);
});

function toggleFolder(folderId: string) {
  expandedFolders.value[folderId] = !expandedFolders.value[folderId];
}

function startCreatingWorkspace() {
  newWorkspaceName.value = "";
  isCreatingWorkspace.value = true;
  nextTick(() => {
    nameInputRef.value?.focus();
  });
}

function saveNewWorkspace() {
  const trimmedName = newWorkspaceName.value.trim();
  if (trimmedName && !isDuplicateName.value) {
    emit("create-workspace", trimmedName);
    cancelCreatingWorkspace();
  }
}

function cancelCreatingWorkspace() {
  isCreatingWorkspace.value = false;
  newWorkspaceName.value = "";
}

function handleDeleteWorkspace() {
  const current = props.workspaces.find(
    (w) => w.id === props.activeWorkspaceId,
  );
  if (!current) return;
  if (confirm(`Deseja realmente excluir o workspace "${current.name}"?`)) {
    emit("delete-workspace", current.id);
  }
}

function handleCreateFolder(parentId: string | null = null) {
  const name = prompt("Nome da Pasta:");
  if (name?.trim()) {
    emit("create-folder", {
      workspaceId: props.activeWorkspaceId,
      parentId,
      name: name.trim(),
    });
  }
}

function handleDeleteFolder(folderId: string, folderName: string) {
  if (confirm(`Deseja excluir a pasta "${folderName}" e todo seu conteúdo?`)) {
    emit("delete-folder", {
      workspaceId: props.activeWorkspaceId,
      folderId,
    });
  }
}

function handleDeleteRequest(requestId: string, reqName: string) {
  if (confirm(`Deseja excluir a requisição "${reqName}"?`)) {
    emit("delete-request", {
      workspaceId: props.activeWorkspaceId,
      requestId,
    });
  }
}

function getFolders(workspace: Workspace, parentId: string | null) {
  return workspace.folders.filter((f) => (f.parentId || null) === parentId);
}

function getRequests(workspace: Workspace, folderId: string | null) {
  return workspace.requests.filter((r) => (r.folderId || null) === folderId);
}
</script>

<template>
  <div class="panel-container">
    <div class="panel-header">
      <span class="panel-title">Workspaces</span>
      <div class="header-actions">
        <button
          class="icon-btn"
          title="Nova Pasta"
          @click="handleCreateFolder(null)"
        >
          📁+
        </button>
        <button
          class="icon-btn"
          title="Novo Workspace"
          @click="startCreatingWorkspace"
        >
          +
        </button>
      </div>
    </div>

    <!-- Seletor e Ações de Workspace -->
    <div v-if="!isCreatingWorkspace" class="selector-box">
      <select
        :value="activeWorkspaceId"
        class="select-input"
        @change="
          emit('select-workspace', ($event.target as HTMLSelectElement).value)
        "
      >
        <option v-for="ws in workspaces" :key="ws.id" :value="ws.id">
          {{ ws.name }}
        </option>
      </select>
      <button
        class="delete-btn"
        title="Excluir Workspace Ativo"
        :disabled="workspaces.length <= 1"
        @click="handleDeleteWorkspace"
      >
        🗑️
      </button>
    </div>

    <!-- Formulário Inline para Criar Workspace com Validação -->
    <div v-else class="create-box-wrapper">
      <div class="create-box">
        <input
          ref="nameInputRef"
          v-model="newWorkspaceName"
          type="text"
          placeholder="Nome do Workspace..."
          class="create-input"
          :class="{ 'input-error': isDuplicateName }"
          @keyup.enter="saveNewWorkspace"
          @keyup.esc="cancelCreatingWorkspace"
        />
        <button
          class="action-btn save-btn"
          title="Salvar (Enter)"
          :disabled="!newWorkspaceName.trim() || isDuplicateName"
          @click="saveNewWorkspace"
        >
          ✓
        </button>
        <button
          class="action-btn cancel-btn"
          title="Cancelar (Esc)"
          @click="cancelCreatingWorkspace"
        >
          ✕
        </button>
      </div>
      <span v-if="isDuplicateName" class="error-msg">
        Já existe um workspace com esse nome.
      </span>
    </div>

    <!-- Árvore de Requisições e Pastas -->
    <div class="panel-list">
      <template
        v-for="ws in workspaces.filter((w) => w.id === activeWorkspaceId)"
        :key="ws.id"
      >
        <div
          v-if="ws.folders.length === 0 && ws.requests.length === 0"
          class="empty-state"
        >
          Nenhuma pasta ou requisição neste workspace.
        </div>

        <div class="tree-root">
          <div
            v-for="folder in getFolders(ws, null)"
            :key="folder.id"
            class="folder-block"
          >
            <div class="folder-header" @click="toggleFolder(folder.id)">
              <span class="folder-arrow">{{
                expandedFolders[folder.id] ? "▼" : "▶"
              }}</span>
              <span class="folder-icon">📂</span>
              <span class="folder-name">{{ folder.name }}</span>

              <div class="folder-actions">
                <button
                  class="tiny-btn"
                  title="Subpasta"
                  @click.stop="handleCreateFolder(folder.id)"
                >
                  +
                </button>
                <button
                  class="tiny-btn danger"
                  title="Excluir Pasta"
                  @click.stop="handleDeleteFolder(folder.id, folder.name)"
                >
                  ×
                </button>
              </div>
            </div>

            <div v-if="expandedFolders[folder.id]" class="folder-children">
              <div
                v-for="subFolder in getFolders(ws, folder.id)"
                :key="subFolder.id"
                class="folder-block"
              >
                <div class="folder-header" @click="toggleFolder(subFolder.id)">
                  <span class="folder-arrow">{{
                    expandedFolders[subFolder.id] ? "▼" : "▶"
                  }}</span>
                  <span class="folder-icon">📂</span>
                  <span class="folder-name">{{ subFolder.name }}</span>
                  <div class="folder-actions">
                    <button
                      class="tiny-btn danger"
                      title="Excluir Pasta"
                      @click.stop="
                        handleDeleteFolder(subFolder.id, subFolder.name)
                      "
                    >
                      ×
                    </button>
                  </div>
                </div>
                <div
                  v-if="expandedFolders[subFolder.id]"
                  class="folder-children"
                >
                  <div
                    v-for="req in getRequests(ws, subFolder.id)"
                    :key="req.id"
                    class="request-item"
                    @click="emit('open-request', req)"
                  >
                    <span
                      class="method-badge"
                      :class="req.method.toLowerCase()"
                    >
                      {{ req.method }}
                    </span>
                    <span class="req-name" :title="req.name">{{
                      req.name
                    }}</span>
                    <button
                      class="tiny-btn danger req-delete"
                      @click.stop="handleDeleteRequest(req.id, req.name)"
                    >
                      ×
                    </button>
                  </div>
                </div>
              </div>

              <div
                v-for="req in getRequests(ws, folder.id)"
                :key="req.id"
                class="request-item"
                @click="emit('open-request', req)"
              >
                <span class="method-badge" :class="req.method.toLowerCase()">
                  {{ req.method }}
                </span>
                <span class="req-name" :title="req.name">{{ req.name }}</span>
                <button
                  class="tiny-btn danger req-delete"
                  @click.stop="handleDeleteRequest(req.id, req.name)"
                >
                  ×
                </button>
              </div>
            </div>
          </div>

          <div
            v-for="req in getRequests(ws, null)"
            :key="req.id"
            class="request-item root-req"
            @click="emit('open-request', req)"
          >
            <span class="method-badge" :class="req.method.toLowerCase()">
              {{ req.method }}
            </span>
            <span class="req-name" :title="req.name">{{ req.name }}</span>
            <button
              class="tiny-btn danger req-delete"
              @click.stop="handleDeleteRequest(req.id, req.name)"
            >
              ×
            </button>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.panel-container {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border-color);
}

.panel-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--text-muted);
}

.header-actions {
  display: flex;
  gap: 4px;
}

.icon-btn {
  background: #2d2d2d;
  border: 1px solid var(--border-color);
  color: var(--text-main);
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 4px;
  cursor: pointer;
}

.icon-btn:hover {
  background: #383838;
}

.selector-box {
  display: flex;
  gap: 6px;
  padding: 8px 10px;
}

.select-input {
  flex: 1;
  background: #1e1e1e;
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 6px;
  border-radius: 4px;
  font-size: 12px;
  outline: none;
}

.delete-btn {
  background: transparent;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  cursor: pointer;
  padding: 4px 8px;
  font-size: 12px;
}

.delete-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

/* Formulário Inline de Criação com Mensagem de Erro */
.create-box-wrapper {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
}

.create-box {
  display: flex;
  align-items: center;
  gap: 4px;
}

.create-input {
  flex: 1;
  background: #1e1e1e;
  border: 1px solid #0e639c;
  color: var(--text-main);
  padding: 5px 8px;
  border-radius: 4px;
  font-size: 12px;
  outline: none;
}

.create-input.input-error {
  border-color: #e06c75;
}

.error-msg {
  font-size: 10px;
  color: #e06c75;
  padding-left: 2px;
}

.action-btn {
  background: transparent;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  cursor: pointer;
  padding: 4px 8px;
  font-size: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
}

.save-btn {
  color: #98c379;
  border-color: #98c379;
}

.save-btn:hover:not(:disabled) {
  background: rgba(152, 195, 121, 0.15);
}

.save-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
  border-color: var(--border-color);
  color: var(--text-muted);
}

.cancel-btn {
  color: #e06c75;
  border-color: #e06c75;
}

.cancel-btn:hover {
  background: rgba(224, 108, 117, 0.15);
}

.panel-list {
  flex: 1;
  overflow-y: auto;
  padding: 4px;
}

.empty-state {
  padding: 20px;
  text-align: center;
  font-size: 12px;
  color: var(--text-muted);
}

/* Árvore de Pastas */
.folder-header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 4px;
  cursor: pointer;
  user-select: none;
}

.folder-header:hover {
  background: rgba(255, 255, 255, 0.05);
}

.folder-arrow {
  font-size: 9px;
  color: var(--text-muted);
  width: 10px;
}

.folder-icon {
  font-size: 12px;
}

.folder-name {
  font-size: 12px;
  font-weight: 500;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.folder-actions {
  display: none;
  gap: 4px;
}

.folder-header:hover .folder-actions {
  display: flex;
}

.folder-children {
  padding-left: 14px;
}

/* Requisições */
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

.tiny-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: var(--text-main);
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
</style>
