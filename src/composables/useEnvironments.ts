import { ref, watch } from "vue";
import type { Environment } from "../types/sidebar";

const ENVS_STORAGE_KEY = "carteiro_environments";
const ACTIVE_ENV_STORAGE_KEY = "carteiro_active_env_id";

const defaultEnvs: Environment[] = [
  {
    id: "dev-env",
    name: "Development",
    variables: [
      {
        id: "1",
        key: "baseUrl",
        value: "https://jsonplaceholder.typicode.com",
        enabled: true,
      },
    ],
  },
];

function loadEnvsFromStorage(): Environment[] {
  try {
    const raw = localStorage.getItem(ENVS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : defaultEnvs;
  } catch {
    return defaultEnvs;
  }
}

function loadActiveEnvIdFromStorage(): string {
  return localStorage.getItem(ACTIVE_ENV_STORAGE_KEY) || "dev-env";
}

const environments = ref<Environment[]>(loadEnvsFromStorage());
const activeEnvId = ref<string>(loadActiveEnvIdFromStorage());

// Persistência automática no localStorage
watch(
  environments,
  (newEnvs) => {
    localStorage.setItem(ENVS_STORAGE_KEY, JSON.stringify(newEnvs));
  },
  { deep: true },
);

watch(activeEnvId, (newId) => {
  localStorage.setItem(ACTIVE_ENV_STORAGE_KEY, newId);
});

export function useEnvironments() {
  function addEnvironment(name: string) {
    const newEnv: Environment = {
      id: `env-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      name: name.trim() || "Novo Ambiente",
      variables: [],
    };
    environments.value.push(newEnv);
    activeEnvId.value = newEnv.id;
  }

  function deleteEnvironment(id: string) {
    environments.value = environments.value.filter((e) => e.id !== id);
    if (activeEnvId.value === id) {
      activeEnvId.value = environments.value[0]?.id || "";
    }
  }

  function addVariable(envId: string) {
    const env = environments.value.find((e) => e.id === envId);
    if (!env) return;
    env.variables.push({
      id: `var-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      key: "",
      value: "",
      enabled: true,
    });
  }

  function updateVariable(
    envId: string,
    varId: string,
    key: string,
    value: string,
    enabled: boolean,
  ) {
    const env = environments.value.find((e) => e.id === envId);
    if (!env) return;
    const variable = env.variables.find((v) => v.id === varId);
    if (variable) {
      variable.key = key;
      variable.value = value;
      variable.enabled = enabled;
    }
  }

  function deleteVariable(envId: string, varId: string) {
    const env = environments.value.find((e) => e.id === envId);
    if (!env) return;
    env.variables = env.variables.filter((v) => v.id !== varId);
  }

  function importEnvironment(parsedData: any, customName?: string) {
    const finalName =
      customName?.trim() || parsedData.name || "Imported Environment";
    const newEnv: Environment = {
      id: `env-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      name: finalName,
      variables: Array.isArray(parsedData.variables)
        ? parsedData.variables.map((v: any) => ({
            id: `var-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
            key: v.key || "",
            value: v.value || "",
            enabled: typeof v.enabled === "boolean" ? v.enabled : true,
          }))
        : [],
    };
    environments.value.push(newEnv);
    activeEnvId.value = newEnv.id;
  }

  function resolveVariables(text: string): string {
    if (!text) return text;
    const activeEnv = environments.value.find(
      (e) => e.id === activeEnvId.value,
    );
    if (!activeEnv) return text;

    let result = text;
    activeEnv.variables.forEach((v) => {
      if (v.enabled && v.key.trim()) {
        const regex = new RegExp(`{{\\s*${v.key.trim()}\\s*}}`, "g");
        result = result.replace(regex, v.value);
      }
    });
    return result;
  }

  return {
    environments,
    activeEnvId,
    addEnvironment,
    deleteEnvironment,
    addVariable,
    updateVariable,
    deleteVariable,
    importEnvironment,
    resolveVariables,
  };
}
