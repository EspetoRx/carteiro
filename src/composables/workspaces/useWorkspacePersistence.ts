import { onMounted, ref, watch } from "vue";
import type { Workspace } from "../../types/workspaces/workspace";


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
    parts[parts.length - 1] === safeId &&
    parts[parts.length - 2] === "workspace-projects"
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

export function useWorkspacePersistence() {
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
      const initialWorkspaceId = savedActiveWorkspaceId === "" ? "" :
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
    localStorage.setItem(ACTIVE_WORKSPACE_KEY, newId);
  });

  watch(
    workspaces,
    (newValue) => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newValue));
    },
    { deep: true },
  );


  return { workspaces, activeWorkspaceId };
}
