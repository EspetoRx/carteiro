<script setup lang="ts">
import { ref, nextTick } from "vue";
import type { Workspace } from "./../../../types/sidebar";
import { useFileOperations } from "../../../composables/useFileOperations";
import { useEnvironments } from "../../../composables/useEnvironments";
import { open } from "@tauri-apps/plugin-dialog";
import { readTextFile } from "@tauri-apps/plugin-fs";

const props = defineProps<{
  workspaces: Workspace[];
  activeWorkspaceId: string;
}>();

const emit = defineEmits<{
  (e: "select-workspace", id: string): void;
  (e: "create-workspace", name: string): void;
  (e: "delete-workspace", id: string): void;
  (e: "import-workspace", workspaceData: Workspace): void;
}>();

const { saveRequestToFile, openRequestFile, exportEnvironmentToFile } =
  useFileOperations();

const isDropdownOpen = ref(false);
const isCreating = ref(false);
const newWorkspaceName = ref("");
const inputRef = ref<HTMLInputElement | null>(null);

// Estados para gerenciar a importação com conflito via UI embutida
const isImportConflict = ref(false);
const conflictingParsedData = ref<Workspace | null>(null);
const importWorkspaceName = ref("");
const importInputRef = ref<HTMLInputElement | null>(null);

// Estado para gerenciar a confirmação de exclusão embutida (substituindo o window.confirm nativo)
const workspaceToDelete = ref<{ id: string; name: string } | null>(null);
const isWorkspaceExportModalOpen = ref(false);
const pendingWorkspaceExport = ref<Workspace | null>(null);

function startCreating() {
  isCreating.value = true;
  isImportConflict.value = false;
  workspaceToDelete.value = null;
  newWorkspaceName.value = "";
  nextTick(() => {
    inputRef.value?.focus();
  });
}

function confirmCreate() {
  const name = newWorkspaceName.value.trim();
  if (!name) return;

  const nameExists = props.workspaces.some(
    (ws) => ws.name.toLowerCase() === name.toLowerCase(),
  );

  if (nameExists) {
    alert(
      "Já existe um workspace com este nome. Por favor, escolha outro nome.",
    );
    return;
  }

  emit("create-workspace", name);
  isCreating.value = false;
  newWorkspaceName.value = "";
  isDropdownOpen.value = false;
}

function cancelCreate() {
  isCreating.value = false;
  newWorkspaceName.value = "";
}

function handleSelect(id: string) {
  emit("select-workspace", id);
  isDropdownOpen.value = false;
  isCreating.value = false;
  isImportConflict.value = false;
  workspaceToDelete.value = null;
}

function handleDelete(ws: Workspace) {
  if (props.workspaces.length <= 1) {
    alert("Você precisa ter pelo menos um workspace.");
    return;
  }
  // Abre o painel de confirmação embutido no front-end em vez de usar o confirm() nativo
  isCreating.value = false;
  isImportConflict.value = false;
  workspaceToDelete.value = { id: ws.id, name: ws.name };
}

function confirmDeleteWorkspace() {
  if (workspaceToDelete.value) {
    emit("delete-workspace", workspaceToDelete.value.id);
    workspaceToDelete.value = null;
  }
}

function cancelDeleteWorkspace() {
  workspaceToDelete.value = null;
}

// --- EXPORTAÇÃO DO WORKSPACE ---
function openWorkspaceExportModal() {
  const ws = props.workspaces.find((w) => w.id === props.activeWorkspaceId);
  if (!ws) return;

  pendingWorkspaceExport.value = ws;
  isWorkspaceExportModalOpen.value = true;
}

async function confirmWorkspaceExport(mode: "preserve" | "values") {
  const ws = pendingWorkspaceExport.value;
  if (!ws) return;

  const exportData: Workspace = JSON.parse(JSON.stringify(ws));
  const { resolveVariables } = useEnvironments();

  if (mode === "values") {
    exportData.requests = exportData.requests.map((request) => ({
      ...request,
      name: resolveVariables(request.name),
      url: resolveVariables(request.url),
      reqBody: resolveVariables(request.reqBody ?? ""),
      queryParams: (request.queryParams || []).map((param) => ({
        ...param,
        key: resolveVariables(param.key ?? ""),
        value: resolveVariables(param.value ?? ""),
      })),
      headerParams: (request.headerParams || []).map((param) => ({
        ...param,
        key: resolveVariables(param.key ?? ""),
        value: resolveVariables(param.value ?? ""),
      })),
      auth: resolveVariables(request.auth ?? { type: "none" }),
    }));
  }

  const fileContent = JSON.stringify(exportData, null, 2);
  const safeName = ws.name.toLowerCase().replace(/[^a-z0-9]/g, "_");
  const defaultFileName = `${safeName}_workspace.json`;

  try {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const { writeTextFile } = await import("@tauri-apps/plugin-fs");

    const filePath = await save({
      defaultPath: defaultFileName,
      filters: [{ name: "JSON", extensions: ["json"] }],
    });

    if (filePath) {
      await writeTextFile(filePath, fileContent);
    }
  } catch (err: any) {
    if (err?.name !== "AbortError") {
      console.error("Erro ao exportar workspace:", err);
      alert(
        `Não foi possível salvar o arquivo: ${err?.message || String(err)}`,
      );
    }
  } finally {
    isWorkspaceExportModalOpen.value = false;
    pendingWorkspaceExport.value = null;
    isDropdownOpen.value = false;
  }
}

async function exportActiveWorkspace() {
  openWorkspaceExportModal();
}

// --- IMPORTAÇÃO NATIVA USANDO TAURI DIALOG E FS ---
async function triggerImport() {
  try {
    const selectedPath = await open({
      multiple: false,
      filters: [{ name: "JSON", extensions: ["json"] }],
    });

    if (!selectedPath) return;

    const filePathStr = selectedPath as string;
    const content = await readTextFile(filePathStr);
    const parsed = JSON.parse(content);

    if (
      !parsed.name ||
      !Array.isArray(parsed.folders) ||
      !Array.isArray(parsed.requests)
    ) {
      alert("O arquivo selecionado não é um Workspace válido.");
      return;
    }

    const finalName = parsed.name;
    const nameExists = props.workspaces.some(
      (ws) => ws.name.toLowerCase() === finalName.toLowerCase(),
    );

    if (nameExists) {
      conflictingParsedData.value = parsed;
      importWorkspaceName.value = `${finalName} (Importado)`;
      isCreating.value = false;
      workspaceToDelete.value = null;
      isImportConflict.value = true;
      nextTick(() => {
        importInputRef.value?.focus();
      });
      return;
    }

    finalizeImport(parsed, finalName);
  } catch (err: any) {
    if (err?.name !== "AbortError") {
      alert(
        `Erro ao ler o arquivo JSON do workspace: ${err?.message || String(err)}`,
      );
      console.error(err);
    }
  }
}

function confirmImportConflict() {
  const name = importWorkspaceName.value.trim();
  if (!name) {
    alert("Nome inválido.");
    return;
  }

  const nameExists = props.workspaces.some(
    (ws) => ws.name.toLowerCase() === name.toLowerCase(),
  );

  if (nameExists) {
    alert("Já existe outro workspace com esse nome. Escolha outro.");
    return;
  }

  if (conflictingParsedData.value) {
    finalizeImport(conflictingParsedData.value, name);
  }
  cancelImportConflict();
}

function cancelImportConflict() {
  isImportConflict.value = false;
  conflictingParsedData.value = null;
  importWorkspaceName.value = "";
}

function finalizeImport(parsed: Workspace, finalName: string) {
  const newId = `ws-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  parsed.id = newId;
  parsed.name = finalName;

  emit("import-workspace", parsed);
  emit("select-workspace", newId);
  isDropdownOpen.value = false;
}
</script>

<template>
  <div class="workspace-selector">
    <div class="workspace-selector-title">Workspaces</div>
    <div class="selector-header" @click="isDropdownOpen = !isDropdownOpen">
      <span class="workspace-icon">📂</span>
      <span class="active-name">
        {{
          workspaces.find((w) => w.id === activeWorkspaceId)?.name ||
          "Select Workspace"
        }}
      </span>
      <span class="dropdown-arrow">▼</span>
    </div>

    <div v-if="isDropdownOpen" class="dropdown-menu">
      <div class="dropdown-title">Select Workspace</div>

      <div
        v-for="ws in workspaces"
        :key="ws.id"
        class="dropdown-item"
        :class="{ active: ws.id === activeWorkspaceId }"
        @click="handleSelect(ws.id)"
      >
        <span class="ws-label">{{ ws.name }}</span>
        <button
          v-if="workspaces.length > 1"
          class="delete-ws-btn"
          title="Delete Workspace"
          @click.stop="handleDelete(ws)"
        >
          ×
        </button>
      </div>

      <div class="dropdown-divider"></div>

      <!-- Ações de Exportação e Importação -->
      <div class="io-actions">
        <button
          class="io-btn"
          @click.stop="exportActiveWorkspace"
          title="Exportar Workspace atual"
        >
          📤 Export JSON
        </button>
        <button
          class="io-btn"
          @click.stop="triggerImport"
          title="Importar Workspace de um JSON"
        >
          📥 Import JSON
        </button>
      </div>

      <div
        v-if="isWorkspaceExportModalOpen"
        class="workspace-export-modal"
        @click.stop
      >
        <div class="workspace-export-header">
          Export workspace:
          {{ pendingWorkspaceExport?.name || "Current workspace" }}
        </div>
        <div class="workspace-export-body">
          Choose how to export environment variables:
        </div>
        <div class="workspace-export-actions">
          <button class="btn-save" @click="confirmWorkspaceExport('preserve')">
            Export with Variables
          </button>
          <button class="btn-cancel" @click="confirmWorkspaceExport('values')">
            Export with Variables Values
          </button>
        </div>
      </div>

      <div class="dropdown-divider"></div>

      <!-- Formulário inline para confirmação de exclusão de workspace -->
      <div
        v-if="workspaceToDelete"
        class="create-form delete-confirm-box"
        @click.stop
      >
        <div class="conflict-msg delete-msg">
          Delete "{{ workspaceToDelete.name }}"?
        </div>
        <div class="create-actions">
          <button class="btn-delete-confirm" @click="confirmDeleteWorkspace">
            <span aria-hidden="true">&#128465;</span>
            Delete
          </button>
          <button class="btn-cancel" @click="cancelDeleteWorkspace">
            <span aria-hidden="true">&#10005;</span>
            Cancel
          </button>
        </div>
      </div>

      <!-- Formulário inline para conflito de importação -->
      <div v-else-if="isImportConflict" class="create-form" @click.stop>
        <div class="conflict-msg">
          Workspace already exists. Define a new name:
        </div>
        <input
          ref="importInputRef"
          v-model="importWorkspaceName"
          type="text"
          placeholder="New workspace name..."
          @keyup.enter="confirmImportConflict"
          @keyup.esc="cancelImportConflict"
        />
        <div class="create-actions">
          <button class="btn-save" @click="confirmImportConflict">
            <span aria-hidden="true">&#10003;</span>
            Import
          </button>
          <button class="btn-cancel" @click="cancelImportConflict">
            <span aria-hidden="true">&#10005;</span>
            Cancel
          </button>
        </div>
      </div>

      <!-- Formulário inline para criação -->
      <div v-else-if="isCreating" class="create-form" @click.stop>
        <input
          ref="inputRef"
          v-model="newWorkspaceName"
          type="text"
          placeholder="Workspace Name..."
          @keyup.enter="confirmCreate"
          @keyup.esc="cancelCreate"
        />
        <div class="create-actions">
          <button class="btn-save" @click="confirmCreate">
            <span aria-hidden="true">&#10003;</span>
            Save
          </button>
          <button class="btn-cancel" @click="cancelCreate">
            <span aria-hidden="true">&#10005;</span>
            Cancel
          </button>
        </div>
      </div>

      <button v-else class="create-ws-btn" @click.stop="startCreating">
        + New Workspace
      </button>
    </div>
  </div>
</template>

<style scoped>
.workspace-selector {
  position: relative;
  width: 100%;
  border-bottom: 1px solid var(--border-color, #3c3c3c);
  background-color: #1f1f1f;
}

.workspace-selector-title {
  padding: 14px 12px 8px;
  color: var(--text-muted, #aaa);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  border-bottom: 1px solid var(--border-color, #3c3c3c);
}

.selector-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-main, #fff);
  user-select: none;
}

.selector-header:hover {
  background-color: rgba(255, 255, 255, 0.05);
}

.dropdown-arrow {
  margin-left: auto;
  font-size: 10px;
  color: var(--text-muted, #aaa);
}

.dropdown-menu {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  background-color: #252526;
  border: 1px solid var(--border-color, #3c3c3c);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.3);
  z-index: 100;
  padding: 4px 0;
}

.dropdown-title {
  padding: 6px 12px;
  font-size: 11px;
  color: var(--text-muted, #aaa);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.dropdown-item {
  display: flex;
  align-items: center;
  padding: 8px 12px;
  font-size: 13px;
  color: var(--text-main, #fff);
  cursor: pointer;
}

.dropdown-item:hover {
  background-color: #2a2d2e;
}

.dropdown-item.active {
  background-color: #37373d;
}

.ws-label {
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.delete-ws-btn {
  background: transparent;
  border: none;
  color: var(--text-muted, #aaa);
  font-size: 14px;
  cursor: pointer;
  padding: 0 4px;
  border-radius: 3px;
}

.delete-ws-btn:hover {
  color: #e06c75;
}

.dropdown-divider {
  height: 1px;
  background-color: var(--border-color, #3c3c3c);
  margin: 4px 0;
}

.io-actions {
  display: flex;
  gap: 4px;
  padding: 4px 12px;
}

.io-btn {
  flex: 1;
  background-color: #333;
  border: 1px solid #444;
  color: #ddd;
  font-size: 11px;
  padding: 4px 6px;
  border-radius: 3px;
  cursor: pointer;
  text-align: center;
}

.io-btn:hover {
  background-color: #3a3d3e;
  color: #fff;
}

.workspace-export-modal {
  margin: 8px 12px 4px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  background: #1d1d1d;
  border: 1px solid #3c3c3c;
  border-radius: 6px;
}

.workspace-export-header {
  font-size: 12px;
  font-weight: 600;
  color: #fff;
}

.workspace-export-body {
  font-size: 11px;
  color: #d0d0d0;
  line-height: 1.4;
}

.workspace-export-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.workspace-export-actions .btn-save,
.workspace-export-actions .btn-cancel {
  flex: 1;
  min-width: 140px;
}

.create-ws-btn {
  width: 100%;
  background: transparent;
  border: none;
  color: #61afef;
  padding: 8px 12px;
  text-align: left;
  font-size: 13px;
  cursor: pointer;
}

.create-ws-btn:hover {
  background-color: rgba(255, 255, 255, 0.05);
}

.create-form {
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.conflict-msg {
  font-size: 11px;
  color: #e06c75;
  margin-bottom: 2px;
}

.delete-msg {
  font-weight: 500;
  word-break: break-all;
}

.create-form input {
  background-color: #1e1e1e;
  border: 1px solid #0e639c;
  color: #fff;
  padding: 6px 8px;
  font-size: 12px;
  border-radius: 3px;
  outline: none;
}

.create-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
}

.create-actions .btn-save,
.create-actions .btn-cancel,
.create-actions .btn-delete-confirm {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.btn-save {
  background-color: #0e639c;
  color: #fff;
  border: none;
  padding: 4px 10px;
  font-size: 11px;
  border-radius: 3px;
  cursor: pointer;
}

.btn-save:hover {
  background-color: #1177bb;
}

.btn-delete-confirm {
  background-color: #e06c75;
  color: #fff;
  border: none;
  padding: 4px 10px;
  font-size: 11px;
  border-radius: 3px;
  cursor: pointer;
}

.btn-delete-confirm:hover {
  background-color: #d15762;
}

.btn-cancel {
  background-color: transparent;
  color: var(--text-muted, #aaa);
  border: 1px solid var(--border-color, #3c3c3c);
  padding: 4px 8px;
  font-size: 11px;
  border-radius: 3px;
  cursor: pointer;
}

.btn-cancel:hover {
  background-color: rgba(255, 255, 255, 0.05);
  color: #fff;
}

:global(html[data-theme="light"]) .workspace-selector {
  background-color: #ffffff;
  border-color: var(--border-color);
  color: var(--text-main);
}

:global(html[data-theme="light"]) .selector-header,
:global(html[data-theme="light"]) .dropdown-menu,
:global(html[data-theme="light"]) .dropdown-item,
:global(html[data-theme="light"]) .io-btn {
  background-color: #ffffff;
  color: var(--text-main);
  border-color: var(--border-color);
}

:global(html[data-theme="light"]) .selector-header:hover,
:global(html[data-theme="light"]) .dropdown-item:hover,
:global(html[data-theme="light"]) .dropdown-item.active,
:global(html[data-theme="light"]) .io-btn:hover {
  background-color: #e9eef2;
  color: var(--text-main);
}

:global(html[data-theme="light"]) .io-btn {
  border: 1px solid var(--border-color);
  color: var(--text-main);
}

:global(html[data-theme="light"]) .create-form,
:global(html[data-theme="light"]) .workspace-export-modal {
  background-color: #ffffff;
  border-color: var(--border-color);
  color: var(--text-main);
}

:global(html[data-theme="light"]) .create-form input {
  background-color: #ffffff;
  color: var(--text-main);
  border-color: #0e639c;
}

:global(html[data-theme="light"]) .create-form .btn-cancel,
:global(html[data-theme="light"]) .workspace-export-actions .btn-cancel {
  background-color: #ffffff;
  color: var(--text-main);
  border-color: var(--border-color);
}

:global(html[data-theme="light"]) .workspace-selector-title,
:global(html[data-theme="light"]) .dropdown-title {
  color: var(--text-muted);
  border-color: var(--border-color);
}
</style>
