<!-- src/components/sidebar/workspaces/WorkspaceSelector.vue -->
<script setup lang="ts">
import { ref, nextTick } from "vue";
import type { Workspace } from "../../../types/sidebar";
import { useEnvironments } from "../../../composables/useEnvironments";
import { open } from "@tauri-apps/plugin-dialog";
import { readTextFile } from "@tauri-apps/plugin-fs";
import {
  askFileAutoSave,
  performFileOperation,
  rejectIfFileAlreadyOpen,
} from "../../../composables/useFileSessions";

const props = defineProps<{
  workspaces: Workspace[];
  activeWorkspaceId: string;
}>();

const emit = defineEmits<{
  (e: "select-workspace", id: string): void;
  (e: "create-workspace"): void;
  (e: "delete-workspace", id: string): void;
  (
    e: "import-workspace",
    workspaceData: Workspace,
    sourceFile: { path: string; autoSave: boolean },
  ): void;
  (e: "export-workspace"): void; // <-- Evento emitido para exportar workspace ativo
}>();

const { environments, activeEnvId } = useEnvironments();

const isDropdownOpen = ref(false);

const isImportConflict = ref(false);
const conflictingParsedData = ref<Workspace | null>(null);
const importWorkspaceName = ref("");
const importInputRef = ref<HTMLInputElement | null>(null);

const isWorkspaceExportModalOpen = ref(false);
const pendingWorkspaceExport = ref<Workspace | null>(null);
const pendingImportFile = ref<{ path: string; autoSave: boolean } | null>(null);

function handleSelect(id: string) {
  emit("select-workspace", id);
  isDropdownOpen.value = false;
  isImportConflict.value = false;
}

function handleDelete(ws: Workspace) {
  if (props.workspaces.length <= 1) {
    alert("You must have at least one workspace.");
    return;
  }
  isImportConflict.value = false;
  isDropdownOpen.value = false;
  emit("delete-workspace", ws.id);
}

function handleOpenCreateModal() {
  isDropdownOpen.value = false;
  isImportConflict.value = false;
  emit("create-workspace");
}

function openWorkspaceExportModal() {
  emit("export-workspace");
  isDropdownOpen.value = false;
}

async function triggerImport() {
  try {
    const selectedPath = await open({
      multiple: false,
      filters: [{ name: "Carteiro Workspace", extensions: ["cwsk"] }],
    });

    if (!selectedPath) return;

    const filePathStr = selectedPath as string;
    if (rejectIfFileAlreadyOpen(filePathStr)) return;
    const content = await performFileOperation(filePathStr, "reading", () =>
      readTextFile(filePathStr),
    );
    const parsed = JSON.parse(content);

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
    const sourceFile = {
      path: filePathStr,
      autoSave: await askFileAutoSave(filePathStr),
    };

    const finalName = parsed.name;
    const nameExists = props.workspaces.some(
      (ws) => ws.name.toLowerCase() === finalName.toLowerCase(),
    );

    if (nameExists) {
      conflictingParsedData.value = parsed;
      pendingImportFile.value = sourceFile;
      importWorkspaceName.value = `${finalName} (Importado)`;
      isImportConflict.value = true;
      nextTick(() => {
        importInputRef.value?.focus();
      });
      return;
    }

    finalizeImport(parsed, finalName, sourceFile);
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
    if (pendingImportFile.value) {
      finalizeImport(
        conflictingParsedData.value,
        name,
        pendingImportFile.value,
      );
    }
  }
  cancelImportConflict();
}

function cancelImportConflict() {
  isImportConflict.value = false;
  conflictingParsedData.value = null;
  pendingImportFile.value = null;
  importWorkspaceName.value = "";
}

function finalizeImport(
  parsed: Workspace,
  finalName: string,
  sourceFile: { path: string; autoSave: boolean },
) {
  const newId = `ws-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  parsed.id = newId;
  parsed.name = finalName;

  emit("import-workspace", parsed, sourceFile);
  emit("select-workspace", newId);
  isDropdownOpen.value = false;
}

defineExpose({
  triggerImport,
});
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
          @click.stop="openWorkspaceExportModal"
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

      <div class="dropdown-divider"></div>

      <!-- Formulário inline para conflito de importação -->
      <div v-if="isImportConflict" class="create-form" @click.stop>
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

      <!-- Botão que abre o modal principal de criação -->
      <button v-else class="create-ws-btn" @click.stop="handleOpenCreateModal">
        + New Workspace
      </button>
    </div>
  </div>
</template>

<style scoped>
@import "./../../../styles/sidebar/workspaces/workspaces-selector.css";
</style>
