<script setup lang="ts">
import { ref, nextTick } from "vue";
import type { Workspace } from "../../types/sidebar";
import { useFileOperations } from "../../composables/useFileOperations";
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

function startCreating() {
  isCreating.value = true;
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
}

function handleDelete(id: string) {
  if (props.workspaces.length <= 1) {
    alert("Você precisa ter pelo menos um workspace.");
    return;
  }
  if (confirm("Deseja realmente excluir este workspace?")) {
    emit("delete-workspace", id);
  }
}

// --- EXPORTAÇÃO DO WORKSPACE ---
async function exportActiveWorkspace() {
  const ws = props.workspaces.find((w) => w.id === props.activeWorkspaceId);
  if (!ws) return;

  const includeValues = confirm(
    "Deseja exportar os VALORES reais das variáveis de ambiente?\n\n• OK = Exporta com os valores preenchidos.\n• Cancelar = Exporta com os valores vazios (limpos para compartilhamento).",
  );

  const exportData: Workspace = JSON.parse(JSON.stringify(ws));

  if (!includeValues && exportData.environments) {
    exportData.environments = exportData.environments.map((env) => ({
      ...env,
      variables: env.variables.map((v) => ({
        ...v,
        value: "",
      })),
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
    isDropdownOpen.value = false;
  }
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

    let finalName = parsed.name;
    const nameExists = props.workspaces.some(
      (ws) => ws.name.toLowerCase() === finalName.toLowerCase(),
    );

    if (nameExists) {
      const choice = confirm(
        `Já existe um workspace chamado "${finalName}".\n\n• OK = Escolher um novo nome\n• Cancelar = Cancelar importação`,
      );

      if (!choice) return;

      const customName = prompt(
        "Digite um novo nome exclusivo para o workspace:",
        `${finalName} (Importado)`,
      );

      if (!customName || !customName.trim()) {
        alert("Importação cancelada: Nome inválido.");
        return;
      }

      finalName = customName.trim();

      const customExists = props.workspaces.some(
        (ws) => ws.name.toLowerCase() === finalName.toLowerCase(),
      );

      if (customExists) {
        alert("Já existe outro workspace com esse nome. Importação cancelada.");
        return;
      }
    }

    const newId = `ws-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    parsed.id = newId;
    parsed.name = finalName;

    emit("import-workspace", parsed);
    emit("select-workspace", newId);
    isDropdownOpen.value = false;
  } catch (err: any) {
    if (err?.name !== "AbortError") {
      alert(
        `Erro ao ler o arquivo JSON do workspace: ${err?.message || String(err)}`,
      );
      console.error(err);
    }
  }
}
</script>

<template>
  <div class="workspace-selector">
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
      <div class="dropdown-title">Workspaces</div>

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
          title="Excluir Workspace"
          @click.stop="handleDelete(ws.id)"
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
          📤 Export This
        </button>
        <button
          class="io-btn"
          @click.stop="triggerImport"
          title="Importar Workspace de um JSON"
        >
          📥 Import JSON
        </button>
      </div>

      <div class="dropdown-divider"></div>

      <!-- Formulário inline para criação -->
      <div v-if="isCreating" class="create-form" @click.stop>
        <input
          ref="inputRef"
          v-model="newWorkspaceName"
          type="text"
          placeholder="Workspace Name..."
          @keyup.enter="confirmCreate"
          @keyup.esc="cancelCreate"
        />
        <div class="create-actions">
          <button class="btn-save" @click="confirmCreate">Save</button>
          <button class="btn-cancel" @click="cancelCreate">Cancel</button>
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
  gap: 6px;
  justify-content: flex-end;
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
</style>
