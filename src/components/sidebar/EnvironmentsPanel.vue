<script setup lang="ts">
import { ref } from "vue";
import type { Environment } from "../../types/sidebar";
import { useEnvironments } from "../../composables/useEnvironments";
import { useFileOperations } from "../../composables/useFileOperations"; // 1. Importar composable

const props = defineProps<{
  environments: Environment[];
  activeEnvId: string;
}>();

const emit = defineEmits<{
  (e: "select-env", id: string): void;
}>();

// Importa os métodos diretamente do composable
const {
  addEnvironment,
  deleteEnvironment,
  addVariable,
  updateVariable,
  deleteVariable,
  importEnvironment,
} = useEnvironments();

// Estados
const isMenuOpen = ref(false);
const isCreatingEnv = ref(false);
const newEnvName = ref("");

// Importação
const fileInputRef = ref<HTMLInputElement | null>(null);
const pendingImportData = ref<any>(null);
const importEnvName = ref("");
const isImportModalOpen = ref(false);

const { exportEnvironmentToFile } = useFileOperations(); // 2. Extrair a função nativa do Tauri

// ... (manter estados e métodos de import/criação existentes)

function handleCreateEnv() {
  if (!newEnvName.value.trim()) return;
  addEnvironment(newEnvName.value.trim()); // Executa diretamente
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

    // Verifica se já existe um ambiente com o mesmo nome
    const nameExists = props.environments.some(
      (e) => e.name.toLowerCase() === baseName.toLowerCase(),
    );

    importEnvName.value = nameExists ? `${baseName} (Cópia)` : baseName;
    isImportModalOpen.value = true;
  } catch (err) {
    alert("Falha ao ler o arquivo de ambiente JSON.");
  } finally {
    target.value = "";
  }
}

function confirmImport() {
  if (!pendingImportData.value) return;
  importEnvironment(pendingImportData.value, importEnvName.value);
  isImportModalOpen.value = false;
  pendingImportData.value = null;
  importEnvName.value = "";
}

async function exportActiveEnv() {
  const currentEnv = props.environments.find(
    (e) => String(e.id) === String(props.activeEnvId),
  );

  if (!currentEnv) return;

  await exportEnvironmentToFile(currentEnv); // 3. Disparar a janela nativa de salvamento do Tauri
}
</script>

<template>
  <div class="panel-container">
    <!-- Input invisível para carregar o JSON -->
    <input
      ref="fileInputRef"
      type="file"
      accept=".json"
      style="display: none"
      @change="onFileSelected"
    />

    <div class="panel-header">
      <span class="panel-title">Environments & Variables</span>

      <!-- Dropdown + Button -->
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
            <span>Novo Ambiente</span>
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
            <span>Importar Ambiente</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Form de Criação de Novo Ambiente -->
    <div v-if="isCreatingEnv" class="form-box">
      <input
        v-model="newEnvName"
        type="text"
        placeholder="Nome do Ambiente (ex: Staging)"
        class="select-input"
        @keyup.enter="handleCreateEnv"
      />
      <button class="action-btn" @click="handleCreateEnv">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <path
            d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"
          />
          <polyline points="17 21 17 13 7 13 7 21" />
          <polyline points="7 3 7 8 15 8" />
        </svg>
        <span>Salvar</span>
      </button>
    </div>

    <!-- Modal/Form de Confirmação de Importação -->
    <div v-if="isImportModalOpen" class="form-box import-box">
      <div class="import-title">Nome do Ambiente a Importar:</div>
      <div class="import-row">
        <input
          v-model="importEnvName"
          type="text"
          placeholder="Nome do Ambiente"
          class="select-input"
          @keyup.enter="confirmImport"
        />
        <button class="action-btn" @click="confirmImport">Importar</button>
        <button class="cancel-btn" @click="isImportModalOpen = false">✕</button>
      </div>
    </div>

    <!-- Seletor de Ambiente e Ações -->
    <div class="selector-box">
      <select
        :value="activeEnvId"
        class="select-input"
        @change="emit('select-env', ($event.target as HTMLSelectElement).value)"
      >
        <option value="">Default (Global)</option>
        <option v-for="env in environments" :key="env.id" :value="env.id">
          {{ env.name }}
        </option>
      </select>

      <!-- Botão de Exportação -->
      <button
        v-if="activeEnvId"
        class="icon-action-btn"
        title="Exportar Ambiente para JSON"
        @click="exportActiveEnv"
      >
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
          <polyline points="17 8 12 3 7 8"></polyline>
          <line x1="12" y1="3" x2="12" y2="15"></line>
        </svg>
      </button>

      <!-- Botão de Exclusão -->
      <button
        v-if="activeEnvId"
        class="delete-env-btn"
        title="Excluir Ambiente"
        @click="deleteEnvironment(activeEnvId)"
      >
        ✕
      </button>
    </div>

    <!-- Tabela de Variáveis -->
    <div class="panel-list">
      <template
        v-for="env in environments.filter((e) => e.id === activeEnvId)"
        :key="env.id"
      >
        <div class="vars-header">
          <span></span>
          <span>VARIABLE</span>
          <span>VALUE</span>
          <span></span>
        </div>

        <div v-for="v in env.variables" :key="v.id" class="var-row">
          <input
            type="checkbox"
            :checked="v.enabled"
            @change="
              updateVariable(
                env.id,
                v.id,
                v.key,
                v.value,
                ($event.target as HTMLInputElement).checked,
              )
            "
          />
          <input
            type="text"
            placeholder="key"
            :value="v.key"
            class="var-input"
            @input="
              updateVariable(
                env.id,
                v.id,
                ($event.target as HTMLInputElement).value,
                v.value,
                v.enabled,
              )
            "
          />
          <input
            type="text"
            placeholder="valor"
            :value="v.value"
            class="var-input"
            @input="
              updateVariable(
                env.id,
                v.id,
                v.key,
                ($event.target as HTMLInputElement).value,
                v.enabled,
              )
            "
          />
          <button
            class="remove-var-btn"
            title="Remover Variável"
            @click="deleteVariable(env.id, v.id)"
          >
            ✕
          </button>
        </div>

        <button class="add-var-btn" @click="addVariable(env.id)">
          + Adicionar Variável
        </button>
      </template>

      <div v-if="!activeEnvId" class="empty-state">
        Selecione um ambiente acima para gerenciar variáveis como
        <code v-pre>{{ baseUrl }}</code
        >.
      </div>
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
  gap: 6px;
  padding: 8px 10px;
  background: #252526;
  border-bottom: 1px solid var(--border-color);
}

.import-box {
  flex-direction: column;
}

.import-title {
  font-size: 11px;
  color: var(--text-muted);
}

.import-row {
  display: flex;
  gap: 6px;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 4px;
  background: #0e639c;
  color: white;
  border: none;
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 11px;
  cursor: pointer;
}

.action-btn:hover {
  background: #1177bb;
}

.cancel-btn {
  background: transparent;
  border: 1px solid var(--border-color);
  color: var(--text-muted);
  padding: 4px 8px;
  border-radius: 4px;
  cursor: pointer;
}

.selector-box {
  padding: 8px 10px;
  display: flex;
  gap: 6px;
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

.icon-action-btn {
  background: transparent;
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 0 8px;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-action-btn:hover {
  background: #3c3c3c;
}

.delete-env-btn {
  background: transparent;
  border: 1px solid var(--border-color);
  color: #e06c75;
  padding: 0 8px;
  border-radius: 4px;
  cursor: pointer;
}

.panel-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.vars-header {
  display: grid;
  grid-template-columns: 20px 1fr 1fr 20px;
  gap: 6px;
  font-size: 10px;
  font-weight: bold;
  color: var(--text-muted);
  padding-bottom: 4px;
  border-bottom: 1px solid var(--border-color);
}

.var-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.var-input {
  flex: 1;
  min-width: 0;
  background: #1e1e1e;
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 4px 6px;
  border-radius: 4px;
  font-size: 11px;
}

.remove-var-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 10px;
}

.remove-var-btn:hover {
  color: #e06c75;
}

.add-var-btn {
  background: transparent;
  border: 1px dashed var(--border-color);
  color: var(--text-muted);
  font-size: 11px;
  padding: 6px;
  border-radius: 4px;
  cursor: pointer;
  margin-top: 6px;
}

.add-var-btn:hover {
  border-color: #0e639c;
  color: var(--text-main);
}

.empty-state {
  padding: 20px;
  text-align: center;
  font-size: 12px;
  color: var(--text-muted);
}
</style>
