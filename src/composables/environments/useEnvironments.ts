import { ref, watch, computed } from "vue";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { unregisterFileSession } from "../files/useFileSessions";
import type { Environment } from "../../types/environments/environment";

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
    if (raw === null) return [...defaultEnvs];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...defaultEnvs];
  } catch {
    return [...defaultEnvs];
  }
}

function loadActiveEnvIdFromStorage(): string {
  return localStorage.getItem(ACTIVE_ENV_STORAGE_KEY) ?? defaultEnvs[0].id;
}

const environments = ref<Environment[]>([]);
const activeEnvId = ref<string>("");
const secureStorageError = ref("");
let isHydratingSecureSecrets = false;

function serializedEnvironments(next: Environment[]) {
  return next.map((environment) => ({
    ...environment,
    variables: environment.variables.map((variable) => ({
      ...variable,
      value:
        isTauri() && variable.show === false && variable.secretRef
          ? ""
          : variable.value,
    })),
  }));
}

function hydratePersistedEnvironmentState() {
  try {
    const storedEnvs = loadEnvsFromStorage();
    const storedActiveEnvId = loadActiveEnvIdFromStorage();

    environments.value = storedEnvs;

    if (storedActiveEnvId === "") {
      activeEnvId.value = "";
    } else if (
      storedActiveEnvId &&
      environments.value.some((env) => env.id === storedActiveEnvId)
    ) {
      activeEnvId.value = storedActiveEnvId;
    } else {
      activeEnvId.value = environments.value[0]?.id || "";
    }
  } catch {
    environments.value = [...defaultEnvs];
    activeEnvId.value = defaultEnvs[0].id;
  }
}

hydratePersistedEnvironmentState();

watch(
  environments,
  (newEnvs) => {
    if (isHydratingSecureSecrets) return;
    localStorage.setItem(
      ENVS_STORAGE_KEY,
      JSON.stringify(serializedEnvironments(newEnvs)),
    );
  },
  { deep: true },
);

watch(activeEnvId, (newId) => {
  localStorage.setItem(ACTIVE_ENV_STORAGE_KEY, newId);
});

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function secretIdFor(environmentId: string, variableId: string) {
  return `environment:${environmentId}:${variableId}`;
}

export async function ensureEnvironmentSecretsReady() {
  if (!isTauri()) return;

  isHydratingSecureSecrets = true;
  try {
    for (const environment of environments.value) {
      for (const variable of environment.variables) {
        if (variable.show !== false) continue;
        const secretId =
          variable.secretRef || secretIdFor(environment.id, variable.id);
        try {
          if (variable.value || !variable.secretRef) {
            await invoke("set_secure_secret", {
              secretId,
              secret: variable.value,
            });
            variable.secretRef = secretId;
          } else {
            const secret = await invoke<string | null>("get_secure_secret", {
              secretId,
            });
            if (secret === null) {
              throw new Error(
                "The saved secret is missing from the system credential store.",
              );
            }
            variable.value = secret;
            variable.secretRef = secretId;
          }
        } catch (error) {
          secureStorageError.value =
            error instanceof Error ? error.message : String(error);
        }
      }
    }
  } finally {
    isHydratingSecureSecrets = false;
  }
  try {
    localStorage.setItem(
      ENVS_STORAGE_KEY,
      JSON.stringify(serializedEnvironments(environments.value)),
    );
  } catch (error) {
    secureStorageError.value =
      error instanceof Error ? error.message : String(error);
  }
}

export function useEnvironments() {
  const activeEnvironment = computed(() =>
    environments.value.find((e) => e.id === activeEnvId.value),
  );

  function addEnvironment(name: string) {
    const normalizedName = name.trim().toLowerCase();
    if (
      !normalizedName ||
      environments.value.some(
        (environment) =>
          environment.name.trim().toLowerCase() === normalizedName,
      )
    ) {
      return null;
    }

    const newEnv: Environment = {
      id: `env-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      name: name.trim(),
      variables: [],
    };
    environments.value.push(newEnv);
    activeEnvId.value = newEnv.id;
    return newEnv;
  }

  function deleteEnvironment(id: string) {
    const environment = environments.value.find((item) => item.id === id);
    if (environment && isTauri()) {
      for (const variable of environment.variables) {
        if (!variable.secretRef) continue;
        void invoke("delete_secure_secret", {
          secretId: variable.secretRef,
        }).catch((error: unknown) => {
          secureStorageError.value =
            error instanceof Error ? error.message : String(error);
        });
      }
    }
    environments.value = environments.value.filter((e) => e.id !== id);
    unregisterFileSession(`environment:${id}`);
    if (activeEnvId.value === id) {
      activeEnvId.value = "";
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

  function addVariableToEnvironment(envId: string, key: string, value: string) {
    const env = environments.value.find((e) => e.id === envId);
    const normalizedKey = key.trim();
    if (!env || !normalizedKey) return false;

    const existing = env.variables.find((v) => v.key.trim() === normalizedKey);
    if (existing) {
      return false;
    }
    env.variables.push({
      id: `var-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      key: normalizedKey,
      value,
      enabled: true,
    });
    return true;
  }

  async function updateVariable(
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
      if (isTauri() && variable.show === false) {
        const secretId =
          variable.secretRef || secretIdFor(envId, variable.id);
        try {
          await invoke("set_secure_secret", { secretId, secret: value });
          variable.secretRef = secretId;
          secureStorageError.value = "";
        } catch (error) {
          secureStorageError.value =
            error instanceof Error ? error.message : String(error);
          return;
        }
      } else if (isTauri() && variable.secretRef) {
        await invoke("delete_secure_secret", {
          secretId: variable.secretRef,
        });
        variable.secretRef = undefined;
      }
      variable.key = key;
      variable.value = value;
      variable.enabled = enabled;
    }
  }

  async function setVariableSecret(
    envId: string,
    varId: string,
    secret: boolean,
  ) {
    const env = environments.value.find((e) => e.id === envId);
    const variable = env?.variables.find((item) => item.id === varId);
    if (!env || !variable || (variable.show === false) === secret) return;

    try {
      if (isTauri() && secret) {
        const secretId = secretIdFor(envId, variable.id);
        await invoke("set_secure_secret", {
          secretId,
          secret: variable.value,
        });
        variable.secretRef = secretId;
      } else if (isTauri() && variable.secretRef) {
        await invoke("delete_secure_secret", {
          secretId: variable.secretRef,
        });
        variable.secretRef = undefined;
      }
      variable.show = !secret;
      secureStorageError.value = "";
    } catch (error) {
      secureStorageError.value =
        error instanceof Error ? error.message : String(error);
    }
  }

  function deleteVariable(envId: string, varId: string) {
    const env = environments.value.find((e) => e.id === envId);
    if (!env) return;
    const variable = env.variables.find((item) => item.id === varId);
    if (isTauri() && variable?.secretRef) {
      void invoke("delete_secure_secret", {
        secretId: variable.secretRef,
      }).catch((error: unknown) => {
        secureStorageError.value =
          error instanceof Error ? error.message : String(error);
      });
    }
    env.variables = env.variables.filter((v) => v.id !== varId);
  }

  async function importEnvironment(
    parsedData: any,
    customName?: string,
  ): Promise<Environment | null> {
    const parsedName =
      typeof parsedData?.name === "string" ? parsedData.name.trim() : "";
    const finalName = customName?.trim() || parsedName || "Imported Environment";
    const normalizedName = finalName.trim().toLowerCase();
    if (
      !normalizedName ||
      environments.value.some(
        (environment) =>
          environment.name.trim().toLowerCase() === normalizedName,
      )
    ) {
      return null;
    }

    const newEnv: Environment = {
      id: `env-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      name: finalName,
      variables: Array.isArray(parsedData.variables)
        ? parsedData.variables.map((v: any) => ({
            id: `var-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
            key: v.key || "",
            value: v.value || "",
            enabled: typeof v.enabled === "boolean" ? v.enabled : true,
            show: typeof v.show === "boolean" ? v.show : true,
          }))
        : [],
    };
    if (isTauri()) {
      for (const variable of newEnv.variables) {
        if (variable.show !== false) continue;
        const secretId = secretIdFor(newEnv.id, variable.id);
        try {
          await invoke("set_secure_secret", {
            secretId,
            secret: variable.value,
          });
          variable.secretRef = secretId;
        } catch (error) {
          secureStorageError.value =
            error instanceof Error ? error.message : String(error);
          throw error;
        }
      }
    }
    environments.value.push(newEnv);
    activeEnvId.value = newEnv.id;
    return newEnv;
  }

  function resolveVariables(data: string): string;
  function resolveVariables<T>(data: T): T;
  function resolveVariables(data: any): any {
    if (data === null || data === undefined) return data;

    const activeEnv = environments.value.find(
      (e) => e.id === activeEnvId.value,
    );
    if (
      !activeEnv ||
      !activeEnv.variables ||
      activeEnv.variables.length === 0
    ) {
      return data;
    }

    if (typeof data === "string") {
      let result = data;
      activeEnv.variables.forEach((v) => {
        if (v.enabled && v.key && v.key.trim()) {
          const escapedKey = escapeRegex(v.key.trim());
          // Flexibiliza para que espaços na chave combinem com espaço, '+' ou '%20' na URL
          const keyPattern = escapedKey.replace(/ /g, "(?:\\s|\\+|%20)+");
          const regex = new RegExp(`{{\\s*${keyPattern}\\s*}}`, "g");
          const replacementVal = v.value ?? "";
          result = result.replace(regex, () => replacementVal);
        }
      });
      return result;
    }

    if (Array.isArray(data)) {
      return data.map((item) => resolveVariables(item));
    }

    if (typeof data === "object") {
      const copy: Record<string, any> = {};
      for (const [key, value] of Object.entries(data)) {
        const resolvedKey = resolveVariables(key);
        copy[resolvedKey] = resolveVariables(value);
      }
      return copy;
    }

    return data;
  }

  function getEnvironmentVariable(key: string): string | undefined {
    const normalizedKey = key.trim();
    if (!normalizedKey) return undefined;

    const variable = activeEnvironment.value?.variables.find(
      (item) => item.enabled && item.key.trim() === normalizedKey,
    );
    return variable?.value;
  }

  function setEnvironmentVariable(key: string, value: unknown): void {
    const normalizedKey = key.trim();
    if (!normalizedKey || !activeEnvironment.value) return;

    const normalizedValue = String(value ?? "");
    const variable = activeEnvironment.value.variables.find(
      (item) => item.key.trim() === normalizedKey,
    );

    if (variable) {
      variable.value = normalizedValue;
      variable.enabled = true;
      if (isTauri() && variable.show === false) {
        const secretId =
          variable.secretRef || secretIdFor(activeEnvironment.value.id, variable.id);
        variable.secretRef = secretId;
        void invoke("set_secure_secret", {
          secretId,
          secret: normalizedValue,
        }).catch((error: unknown) => {
          secureStorageError.value =
            error instanceof Error ? error.message : String(error);
        });
      }
      return;
    }

    activeEnvironment.value.variables.push({
      id: `var-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      key: normalizedKey,
      value: normalizedValue,
      enabled: true,
    });
  }

  return {
    environments,
    activeEnvId,
    activeEnvironment,
    secureStorageError,
    addEnvironment,
    deleteEnvironment,
    addVariable,
    addVariableToEnvironment,
    updateVariable,
    setVariableSecret,
    deleteVariable,
    importEnvironment,
    resolveVariables,
    getEnvironmentVariable,
    setEnvironmentVariable,
  };
}
