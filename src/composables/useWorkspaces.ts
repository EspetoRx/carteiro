/* src/composables/useWorkspaces.ts */
import { ref, computed, watch, onMounted } from "vue";
import type { Workspace, SavedRequest, Environment } from "../types/sidebar";
import type { HttpMethod } from "../types/http";
import type { ProtocolType } from "../types/protocol";
import { useEnvironments } from "./useEnvironments";
import { unregisterFileSession } from "./useFileSessions";

const STORAGE_KEY = "carteiro_workspaces_data";
const ACTIVE_WORKSPACE_KEY = "carteiro_active_workspace_id";

function normalizeWorkspaceProjectPath(path: string) {
  return path.replace(/\\/g, "/").replace(/\/+$/, "").toLocaleLowerCase();
}

function isGeneratedWorkspaceProjectPath(
  path: string | undefined,
  workspaceId: string,
) {
  if (!path) return false;
  const safeId = workspaceId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const parts = path.replace(/\\/g, "/").split("/");
  return (
    parts.at(-1) === safeId &&
    parts.at(-2) === "workspace-projects"
  );
}

const defaultWorkspaces: Workspace[] = [
  {
    id: "default-ws",
    name: "Default Workspace",
    folders: [],
    requests: [],
    activeEnvId: null,
    flows: [],
    environments: [
      {
        id: "env-global",
        name: "Global",
        variables: [
          {
            id: "1",
            key: "baseUrl",
            value: "https://api.example.com",
            enabled: true,
          },
        ],
      },
    ],
  },
];

export function useWorkspaces(
  addNewTab: (tabData: any) => void,
  onDeletedSavedRequest?: (requestId: string) => void,
) {
  const workspaces = ref<Workspace[]>(defaultWorkspaces);
  const activeWorkspaceId = ref<string>(
    defaultWorkspaces[0]?.id || "default-ws",
  );

  function hydratePersistedState() {
    try {
      const savedData = localStorage.getItem(STORAGE_KEY);
      const parsed = savedData ? JSON.parse(savedData) : defaultWorkspaces;

      if (Array.isArray(parsed) && parsed.length > 0) {
        const claimedProjectPaths = new Set<string>();
        for (const workspace of parsed as Workspace[]) {
          workspace.projectPathSelected ??=
            Boolean(workspace.projectPath) &&
            !isGeneratedWorkspaceProjectPath(
              workspace.projectPath,
              workspace.id,
            );
          if (!workspace.projectPath) continue;
          const normalizedPath = normalizeWorkspaceProjectPath(
            workspace.projectPath,
          );
          if (claimedProjectPaths.has(normalizedPath)) {
            workspace.projectPath = undefined;
            workspace.projectPathSelected = false;
            workspace.projectInitialized = false;
            continue;
          }
          claimedProjectPaths.add(normalizedPath);
        }
        workspaces.value = parsed;
      }

      const savedActiveWorkspaceId = localStorage.getItem(ACTIVE_WORKSPACE_KEY);
      const initialWorkspaceId =
        savedActiveWorkspaceId &&
        workspaces.value.some((w) => w.id === savedActiveWorkspaceId)
          ? savedActiveWorkspaceId
          : workspaces.value[0]?.id || "default-ws";

      activeWorkspaceId.value = initialWorkspaceId;
    } catch {
      workspaces.value = defaultWorkspaces;
      activeWorkspaceId.value = defaultWorkspaces[0]?.id || "default-ws";
    }
  }

  onMounted(() => {
    hydratePersistedState();
  });

  watch(activeWorkspaceId, (newId) => {
    if (newId) {
      localStorage.setItem(ACTIVE_WORKSPACE_KEY, newId);
    }
  });

  watch(
    workspaces,
    (newValue) => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newValue));
    },
    { deep: true },
  );

  const activeWorkspace = computed(() => {
    return (
      workspaces.value.find((w) => w.id === activeWorkspaceId.value) ||
      workspaces.value[0]
    );
  });

  const environments = computed(
    () => activeWorkspace.value?.environments || [],
  );

  const activeEnvId = computed({
    get: () => activeWorkspace.value?.activeEnvId || "",
    set: (id: string) => {
      if (activeWorkspace.value) {
        activeWorkspace.value.activeEnvId = id;
      }
    },
  });

  const activeEnvVariables = computed(() => {
    const currentEnv = environments.value.find(
      (e) => e.id === activeEnvId.value,
    );
    if (!currentEnv) return {};

    return currentEnv.variables
      .filter((v) => v.enabled)
      .reduce<Record<string, string>>((acc, curr) => {
        acc[curr.key] = curr.value;
        return acc;
      }, {});
  });

  function handleCreateWorkspace(name: string) {
    const normalizedName = name.trim().toLowerCase();
    if (
      !normalizedName ||
      workspaces.value.some(
        (workspace) => workspace.name.trim().toLowerCase() === normalizedName,
      )
    ) {
      return false;
    }

    const newWs: Workspace = {
      id: `ws-${Date.now()}`,
      name: name.trim(),
      folders: [],
      requests: [],
      activeEnvId: null,
      flows: [],
      environments: [],
    };
    workspaces.value.push(newWs);
    activeWorkspaceId.value = newWs.id;
    return true;
  }

  function handleDeleteWorkspace(id: string) {
    if (workspaces.value.length <= 1) return;
    workspaces.value = workspaces.value.filter((w) => w.id !== id);
    unregisterFileSession(`workspace:${id}`);
    if (activeWorkspaceId.value === id) {
      activeWorkspaceId.value = workspaces.value[0].id;
    }
  }

  function handleCreateFolder({
    workspaceId,
    parentId,
    name,
  }: {
    workspaceId: string;
    parentId: string | null;
    name: string;
  }) {
    const ws = workspaces.value.find((w) => w.id === workspaceId);
    if (ws) {
      const newFolder = {
        id: `folder-${Date.now()}`,
        name,
        parentId,
      };
      ws.folders = [...ws.folders, newFolder];
    }
  }

  function handleDeleteFolder({
    workspaceId,
    folderId,
  }: {
    workspaceId: string;
    folderId: string;
  }) {
    const ws = workspaces.value.find((w) => w.id === workspaceId);
    if (ws) {
      ws.folders = ws.folders.filter(
        (f) => f.id !== folderId && f.parentId !== folderId,
      );
      ws.requests = ws.requests.filter((r) => r.folderId !== folderId);
    }
  }

  function handleCreateRequest({
    workspaceId,
    folderId,
    name,
    method,
    protocol,
    url,
    protocolConfig,
  }: {
    workspaceId: string;
    folderId: string | null;
    name: string;
    method: HttpMethod;
    protocol?: ProtocolType;
    url?: string;
    protocolConfig?: Record<string, any>;
  }) {
    const ws = workspaces.value.find((w) => w.id === workspaceId);
    if (ws) {
      const newReq: SavedRequest = {
        id: `req-${Date.now()}`,
        folderId,
        name,
        method: method || "GET",
        protocol: protocol || "http",
        url: url || "",
        protocolConfig: protocolConfig
          ? JSON.parse(JSON.stringify(protocolConfig))
          : undefined,
        reqBody: "",
        queryParams: [],
        headerParams: [],
        auth: { type: "none" },
      };
      ws.requests = [...ws.requests, newReq];

      addNewTab({
        name: newReq.name,
        method: newReq.method,
        protocol: newReq.protocol,
        protocolConfig: newReq.protocolConfig,
        url: newReq.url,
        reqBody: newReq.reqBody,
        workspaceId: ws.id,
        savedRequestId: newReq.id,
        queryParams: newReq.queryParams,
        headerParams: newReq.headerParams,
        auth: newReq.auth,
      });
    }
  }

  function handleDeleteRequest({
    workspaceId,
    requestId,
  }: {
    workspaceId: string;
    requestId: string;
  }) {
    const ws = workspaces.value.find((w) => w.id === workspaceId);
    if (ws) {
      ws.requests = ws.requests.filter((r) => r.id !== requestId);
    }

    onDeletedSavedRequest?.(requestId);
  }

  function handleImportWorkspace(workspaceData: Workspace) {
    console.log("[DEBUG 2] handleImportWorkspace chamado com:", workspaceData);
    console.log(
      "[DEBUG 2] environments do workspace importado:",
      workspaceData.environments,
    );

    if (!Array.isArray(workspaceData.environments)) {
      workspaceData.environments = [];
    }

    if (workspaceData.environments.length > 0) {
      const { environments: globalEnvs, activeEnvId: globalActiveEnvId } =
        useEnvironments();

      console.log(
        "[DEBUG 2] Environments globais antes da mesclagem:",
        globalEnvs.value,
      );

      for (const env of workspaceData.environments) {
        const existingEnvIndex = globalEnvs.value.findIndex(
          (e) => e.id === env.id,
        );

        if (existingEnvIndex !== -1) {
          console.log(
            "[DEBUG 2] Ambiente já existe globalmente, atualizando variáveis para o ID:",
            env.id,
          );
          // Se já existe, atualiza as variáveis e o nome com os dados do arquivo importado
          globalEnvs.value[existingEnvIndex].name = env.name;
          globalEnvs.value[existingEnvIndex].variables = env.variables;
        } else {
          console.log("[DEBUG 2] Adicionando novo ambiente globalmente:", env);
          globalEnvs.value.push(env);
        }
      }

      if (
        workspaceData.activeEnvId &&
        globalEnvs.value.some((e) => e.id === workspaceData.activeEnvId)
      ) {
        globalActiveEnvId.value = workspaceData.activeEnvId;
      } else if (workspaceData.environments[0]) {
        globalActiveEnvId.value = workspaceData.environments[0].id;
      }

      console.log(
        "[DEBUG 2] activeEnvId global atualizado para:",
        globalActiveEnvId.value,
      );
    }

    workspaces.value.push(workspaceData);
    activeWorkspaceId.value = workspaceData.id;
  }

  return {
    workspaces,
    activeWorkspaceId,
    activeWorkspace,
    environments,
    activeEnvId,
    activeEnvVariables,
    handleCreateWorkspace,
    handleDeleteWorkspace,
    handleCreateFolder,
    handleDeleteFolder,
    handleCreateRequest,
    handleDeleteRequest,
    handleImportWorkspace,
  };
}
