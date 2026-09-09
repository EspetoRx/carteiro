/* src/composables/useWorkspaces.ts */
import { ref, computed, watch, onMounted } from "vue";
import type { Workspace, SavedRequest, Environment } from "../types/sidebar";
import type { HttpMethod } from "../types/http";

const STORAGE_KEY = "carteiro_workspaces_data";
const ACTIVE_WORKSPACE_KEY = "carteiro_active_workspace_id";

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
    const newWs: Workspace = {
      id: `ws-${Date.now()}`,
      name,
      folders: [],
      requests: [],
      activeEnvId: null,
      flows: [],
      environments: [],
    };
    workspaces.value.push(newWs);
    activeWorkspaceId.value = newWs.id;
  }

  function handleDeleteWorkspace(id: string) {
    if (workspaces.value.length <= 1) return;
    workspaces.value = workspaces.value.filter((w) => w.id !== id);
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
  }: {
    workspaceId: string;
    folderId: string | null;
    name: string;
    method: HttpMethod;
  }) {
    const ws = workspaces.value.find((w) => w.id === workspaceId);
    if (ws) {
      const newReq: SavedRequest = {
        id: `req-${Date.now()}`,
        folderId,
        name,
        method,
        url: "",
        reqBody: "",
        queryParams: [],
        headerParams: [],
        auth: { type: "none" },
      };
      ws.requests = [...ws.requests, newReq];

      addNewTab({
        name: newReq.name,
        method: newReq.method,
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

  function handleImportWorkspace(importedWorkspace: Workspace) {
    workspaces.value.push(importedWorkspace);
    activeWorkspaceId.value = importedWorkspace.id;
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
