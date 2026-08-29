<script setup lang="ts">
import { ref, computed } from "vue";
import type { Tab } from "../types/tab";
import {
  generateCodeSnippet,
  type CodeLanguage,
} from "../utils/codeGenerators";
import { useEnvironments } from "../composables/useEnvironments";

const props = defineProps<{
  tab: Tab;
  isOpen: boolean;
  envVariables?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "close"): void;
}>();

const { activeEnvironment } = useEnvironments();

// Mapeia reativamente as variáveis ativas e habilitadas do ambiente selecionado no momento
const currentEnvVariables = computed<Record<string, string>>(() => {
  const map: Record<string, string> = {};
  if (activeEnvironment.value?.variables) {
    for (const v of activeEnvironment.value.variables) {
      if (v.enabled && v.key && v.key.trim()) {
        map[v.key.trim()] = v.value ?? "";
      }
    }
  }
  if (props.envVariables) {
    Object.assign(map, props.envVariables);
  }
  return map;
});

const selectedLang = ref<CodeLanguage>("curl");
const copied = ref(false);
const resolveVars = ref(false); // Alterna entre mostrar {{nome}} e os valores reais

function resolveVariable(str: string): string {
  const envs = currentEnvVariables.value;
  if (!envs || Object.keys(envs).length === 0) return str;

  return str.replace(/\{\{\s*(.*?)\s*\}\}/g, (match, varName) => {
    const key = varName.trim();
    if (Object.prototype.hasOwnProperty.call(envs, key)) {
      return envs[key];
    }
    return match;
  });
}

const codeSnippet = computed(() => {
  const resolver = resolveVars.value ? resolveVariable : undefined;
  return generateCodeSnippet(props.tab, selectedLang.value, resolver);
});

async function copyToClipboard() {
  try {
    await navigator.clipboard.writeText(codeSnippet.value);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 2000);
  } catch (err) {
    console.error("Erro ao copiar:", err);
  }
}
</script>

<template>
  <aside class="export-sidebar" :class="{ open: isOpen }">
    <div class="sidebar-content-wrapper">
      <div class="sidebar-header">
        <div class="header-title">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <polyline points="16 18 22 12 16 6"></polyline>
            <polyline points="8 6 2 12 8 18"></polyline>
          </svg>
          <span>Code Snippet</span>
        </div>
        <button class="close-btn" @click="emit('close')" title="Fechar Sidebar">
          ✕
        </button>
      </div>

      <div class="sidebar-body">
        <!-- Seletor de Linguagens -->
        <div class="lang-selector">
          <label for="lang-select">Language / Library:</label>
          <select id="lang-select" v-model="selectedLang" class="select-input">
            <option value="curl">cURL</option>
            <option value="fetch">JavaScript (Fetch)</option>
            <option value="axios">JavaScript (Axios)</option>
            <option value="python">Python (Requests)</option>
          </select>
        </div>

        <!-- Toggle para Mostrar/Ocultar Valores das Variáveis -->
        <div class="var-toggle-container">
          <label class="toggle-label">
            <input
              type="checkbox"
              v-model="resolveVars"
              class="checkbox-input"
            />
            <span>Replace Variables with its values</span>
          </label>
        </div>

        <!-- Bloco de Código -->
        <div class="code-container">
          <div class="code-actions">
            <span class="lang-tag">{{ selectedLang.toUpperCase() }}</span>
            <button
              class="copy-btn"
              :class="{ success: copied }"
              @click="copyToClipboard"
            >
              {{ copied ? "✓ Copied!" : "Copy" }}
            </button>
          </div>
          <pre class="code-block"><code>{{ codeSnippet }}</code></pre>
        </div>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.export-sidebar {
  width: 0;
  opacity: 0;
  background-color: #252526;
  border-left: 1px solid transparent;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;

  /* Transição suave para redimensionar */
  transition:
    width 0.28s cubic-bezier(0.4, 0, 0.2, 1),
    opacity 0.2s ease,
    border-color 0.28s ease;
  flex-shrink: 0;
}

.export-sidebar.open {
  width: 340px;
  opacity: 1;
  border-left-color: var(--border-color);
}

.sidebar-content-wrapper {
  width: 340px;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.sidebar-header {
  padding: 10px 14px;
  background: #1e1e1e;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.header-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-main);
}

.close-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 14px;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 4px;
}

.close-btn:hover {
  color: var(--text-main);
  background: rgba(255, 255, 255, 0.1);
}

.sidebar-body {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
  overflow-y: auto;
}

.lang-selector {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--text-muted);
}

.select-input {
  background: #1e1e1e;
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 6px 10px;
  border-radius: 4px;
  font-size: 13px;
  outline: none;
  cursor: pointer;
}

.select-input:focus {
  border-color: #0e639c;
}

.var-toggle-container {
  display: flex;
  align-items: center;
  font-size: 12px;
  color: var(--text-main);
  background: #1e1e1e;
  padding: 8px 10px;
  border-radius: 4px;
  border: 1px solid var(--border-color);
}

.toggle-label {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  user-select: none;
}

.checkbox-input {
  accent-color: #0e639c;
  cursor: pointer;
}

.code-container {
  background: #1e1e1e;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  flex: 1;
}

.code-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 10px;
  background: #181818;
  border-bottom: 1px solid var(--border-color);
}

.lang-tag {
  font-size: 10px;
  font-weight: bold;
  color: #0e639c;
}

.copy-btn {
  background: #2d2d2d;
  border: 1px solid var(--border-color);
  color: var(--text-main);
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
}

.copy-btn:hover {
  background: #383838;
}

.copy-btn.success {
  background: #2e7d32;
  border-color: #4caf50;
  color: #ffffff;
}

.code-block {
  margin: 0;
  padding: 10px;
  font-family: "Fira Code", Monaco, Consolas, "Courier New", monospace;
  font-size: 12px;
  line-height: 1.4;
  color: #ce9178;
  white-space: pre-wrap;
  word-break: break-all;
  overflow-y: auto;
  flex: 1;
}
</style>
