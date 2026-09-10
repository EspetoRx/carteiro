<!-- src/components/sidebar/workspaces/WorkspaceSelector.vue -->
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
const { environments, activeEnvId } = useEnvironments();

const isDropdownOpen = ref(false);
const isCreating = ref(false);
const newWorkspaceName = ref("");
const inputRef = ref<HTMLInputElement | null>(null);

const isImportConflict = ref(false);
const conflictingParsedData = ref<Workspace | null>(null);
const importWorkspaceName = ref("");
const importInputRef = ref<HTMLInputElement | null>(null);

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
  exportData.environments = JSON.parse(
    JSON.stringify(environments.value || []),
  );
  exportData.activeEnvId = activeEnvId.value || null;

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
  const defaultFileName = `${safeName}.cwsk`;

  try {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const { writeTextFile } = await import("@tauri-apps/plugin-fs");

    const filePath = await save({
      defaultPath: defaultFileName,
      filters: [{ name: "Carteiro Workspace", extensions: ["cwsk"] }],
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

async function triggerImport() {
  try {
    const selectedPath = await open({
      multiple: false,
      filters: [{ name: "Carteiro Workspace", extensions: ["cwsk"] }],
    });

    if (!selectedPath) return;

    const filePathStr = selectedPath as string;
    const content = await readTextFile(filePathStr);
    const parsed = JSON.parse(content);

    // 🔍 LOG 1: Inspecione o que veio do arquivo .cwsk
    console.log("[DEBUG 1] Conteúdo bruto do .cwsk lido:", parsed);
    console.log("[DEBUG 1] Environments no .cwsk:", parsed.environments);

    if (
      !parsed.name ||
      !Array.isArray(parsed.folders) ||
      !Array.isArray(parsed.requests)
    ) {
      alert("O arquivo selecionado não é um arquivo .cwsk válido.");
      return;
    }

    if (!Array.isArray(parsed.environments)) {
      parsed.environments = [];
    }
    if (parsed.activeEnvId === undefined) {
      parsed.activeEnvId = null;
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
        `Erro ao ler o arquivo .cwsk do workspace: ${err?.message || String(err)}`,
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
  emit("select-workspace", newId); // <-- O problema está aqui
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

      <div class="io-actions">
        <button
          class="io-btn"
          @click.stop="exportActiveWorkspace"
          title="Exportar Workspace atual (.cwsk)"
        >
          📤 Export .cwsk
        </button>
        <button
          class="io-btn"
          @click.stop="triggerImport"
          title="Importar Workspace de um arquivo .cwsk"
        >
          📥 Import .cwsk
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
@import "./../../../styles/sidebar/workspaces/workspaces-selector.css";
</style>
