<script setup lang="ts">
import { ref } from "vue";
import type { Environment } from "../../types/sidebar";
import { useEnvironments } from "../../composables/useEnvironments";

const props = defineProps<{
  environments: Environment[];
}>();

const { addEnvironment, importEnvironment } = useEnvironments();

const isMenuOpen = ref(false);
const isCreatingEnv = ref(false);
const newEnvName = ref("");

const fileInputRef = ref<HTMLInputElement | null>(null);
const pendingImportData = ref<any>(null);
const importEnvName = ref("");
const isImportModalOpen = ref(false);

function handleCreateEnv() {
  if (!newEnvName.value.trim()) return;
  addEnvironment(newEnvName.value.trim());
  cancelCreateEnv();
}

function cancelCreateEnv() {
  newEnvName.value = "";
  isCreatingEnv.value = false;
}

function openCreateForm() {
  isMenuOpen.value = false;
  isCreatingEnv.value = true;
}

function triggerFileInput() {
  isMenuOpen.value = false;
  fileInputRef.value?.click();
}

async function onFileSelected(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const data = JSON.parse(text);

    if (!data || typeof data !== "object") {
      alert("Arquivo JSON inválido.");
      return;
    }

    pendingImportData.value = data;
    const baseName = data.name || "Imported Environment";

    const nameExists = props.environments.some(
      (e) => e.name.toLowerCase() === baseName.toLowerCase(),
    );

    importEnvName.value = nameExists ? `${baseName} (Cópia)` : baseName;
    isImportModalOpen.value = true;
  } catch {
    alert("Falha ao ler o arquivo de ambiente JSON.");
  } finally {
    target.value = "";
  }
}

function confirmImport() {
  if (!importEnvName.value.trim() || !pendingImportData.value) return;
  importEnvironment(pendingImportData.value, importEnvName.value.trim());
  isImportModalOpen.value = false;
  pendingImportData.value = null;
  importEnvName.value = "";
}
</script>

<template>
  <input
    ref="fileInputRef"
    type="file"
    accept=".json"
    style="display: none"
    @change="onFileSelected"
  />

  <div class="panel-header">
    <span class="panel-title">Environments & Variables</span>

    <div class="plus-dropdown-wrapper">
      <button
        class="icon-btn"
        title="Opções de Ambiente"
        @click="isMenuOpen = !isMenuOpen"
      >
        +
      </button>

      <div
        v-if="isMenuOpen"
        class="dropdown-menu"
        @mouseleave="isMenuOpen = false"
      >
        <button class="dropdown-item" @click="openCreateForm">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <line x1="12" y1="5" x2="12" y2="19"></line>
            <line x1="5" y1="12" x2="19" y2="12"></line>
          </svg>
          <span>New Environment</span>
        </button>

        <button class="dropdown-item" @click="triggerFileInput">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" y1="15" x2="12" y2="3"></line>
          </svg>
          <span>Import Environment</span>
        </button>
      </div>
    </div>
  </div>

  <!-- Criar Novo Ambiente -->
  <div v-if="isCreatingEnv" class="form-box">
    <input
      v-model="newEnvName"
      type="text"
      placeholder="Environment Name (e.g., Staging)"
      class="select-input"
      @keyup.enter="handleCreateEnv"
    />
    <button
      class="action-btn"
      :disabled="!newEnvName.trim()"
      @click="handleCreateEnv"
    >
      Save
    </button>
    <button class="cancel-btn" title="Cancel" @click="cancelCreateEnv">
      ✕
    </button>
  </div>

  <!-- Importar Ambiente -->
  <div v-if="isImportModalOpen" class="form-box import-box">
    <div class="import-title">Environment Name to Import:</div>
    <div class="import-row">
      <input
        v-model="importEnvName"
        type="text"
        placeholder="Environment Name"
        class="select-input"
        @keyup.enter="confirmImport"
      />
      <button
        class="action-btn"
        :disabled="!importEnvName.trim()"
        @click="confirmImport"
      >
        Import
      </button>
      <button
        class="cancel-btn"
        title="Cancel"
        @click="isImportModalOpen = false"
      >
        ✕
      </button>
    </div>
  </div>
</template>

<style scoped>
.panel-header {
  padding: 10px 12px;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.panel-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--text-muted);
}
.plus-dropdown-wrapper {
  position: relative;
}
.icon-btn {
  background: transparent;
  border: none;
  color: var(--text-main);
  font-size: 14px;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 4px;
}
.icon-btn:hover {
  background: #2a2d2e;
}
.dropdown-menu {
  position: absolute;
  right: 0;
  top: 100%;
  margin-top: 4px;
  background: #252526;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.4);
  z-index: 50;
  display: flex;
  flex-direction: column;
  min-width: 150px;
}
.dropdown-item {
  display: flex;
  align-items: center;
  gap: 8px;
  background: transparent;
  border: none;
  color: var(--text-main);
  padding: 8px 10px;
  font-size: 11px;
  cursor: pointer;
  text-align: left;
}
.dropdown-item:hover {
  background: #0e639c;
  color: white;
}
.form-box {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  background: #252526;
  border-bottom: 1px solid var(--border-color);
  box-sizing: border-box;
}
.import-box {
  flex-direction: column;
  align-items: stretch;
}
.import-title {
  font-size: 11px;
  color: var(--text-muted);
}
.import-row {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
}
.select-input {
  flex: 1;
  min-width: 0; /* Impede que o input empurre os botões para fora da sidebar */
  background: #1e1e1e;
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 6px;
  border-radius: 4px;
  font-size: 12px;
  outline: none;
  box-sizing: border-box;
}
.action-btn {
  flex-shrink: 0;
  background: #0e639c;
  color: white;
  border: none;
  padding: 5px 8px;
  border-radius: 4px;
  font-size: 11px;
  cursor: pointer;
  transition: opacity 0.15s ease;
}
.action-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.action-btn:not(:disabled):hover {
  background: #1177bb;
}
.cancel-btn {
  flex-shrink: 0;
  background: transparent;
  border: 1px solid var(--border-color);
  color: var(--text-muted);
  padding: 4px 8px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.cancel-btn:hover {
  color: var(--text-main);
  border-color: #666;
  background: rgba(255, 255, 255, 0.05);
}
</style>
