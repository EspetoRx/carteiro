<script setup lang="ts">
import { ref, computed } from "vue";
import type { Tab } from "../../types/app/tab";
import {
  CODE_TARGETS,
  generateCodeSnippet,
  generateFlowCodeSnippet,
  type FlowCodeRequest,
  type CodeLanguage,
} from "../../utils/requests/codeGenerators";
import { useEnvironments } from "../../composables/environments/useEnvironments";
import type { Flow } from "../../types/flows/flow";
import { PhCheck, PhCode, PhX } from "@phosphor-icons/vue";

const props = defineProps<{
  tab: Tab;
  flow?: Flow | null;
  flowRequests?: FlowCodeRequest[];
  missingFlowRequestIds?: string[];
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
const targetGroups = computed(() => {
  const groups = new Map<string, typeof CODE_TARGETS[number][]>();
  for (const target of CODE_TARGETS) {
    const options = groups.get(target.group) || [];
    options.push(target);
    groups.set(target.group, options);
  }
  return [...groups.entries()];
});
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
  if (props.flow) {
    return generateFlowCodeSnippet(
      props.flowRequests || [],
      selectedLang.value,
      resolver,
      props.flow.name,
      props.missingFlowRequestIds,
    );
  }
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
          <PhCode :size="16" aria-hidden="true" />
          <span>Code Snippet</span>
        </div>
        <button class="close-btn" @click="emit('close')" title="Fechar Sidebar">
          <PhX :size="16" weight="bold" aria-hidden="true" />
        </button>
      </div>

      <div class="sidebar-body">
        <!-- Seletor de Linguagens -->
        <div class="lang-selector">
          <label for="lang-select">Language / Library:</label>
          <select id="lang-select" v-model="selectedLang" class="select-input">
            <optgroup
              v-for="[group, targets] in targetGroups"
              :key="group"
              :label="group"
            >
              <option
                v-for="target in targets"
                :key="target.value"
                :value="target.value"
              >
                {{ target.label }}
              </option>
            </optgroup>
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
              <PhCheck v-if="copied" :size="14" aria-hidden="true" />
              {{ copied ? "Copied!" : "Copy" }}
            </button>
          </div>
          <pre class="code-block"><code>{{ codeSnippet }}</code></pre>
        </div>
      </div>
    </div>
  </aside>
</template>

<style scoped>
@import "../../styles/files/export-sidebar.css";
</style>
