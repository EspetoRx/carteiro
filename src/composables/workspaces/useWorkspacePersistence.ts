import { onMounted, ref, watch } from "vue";
import { isTauri } from "@tauri-apps/api/core";
import type { Workspace } from "../../types/workspaces/workspace";
import { useI18n } from "../../i18n";
import { showAppAlert } from "../app/useAppAlerts";
import {
  browserWorkspaceStorage,
  isWorkspaceCollection,
  saveBrowserWorkspaceBackup,
} from "../../utils/workspaces/browserWorkspaceBackup";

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
  const { t } = useI18n();
  const desktop = isTauri();
  const workspaces = ref<Workspace[]>(JSON.parse(JSON.stringify(defaultWorkspaces)));
  let hydrated = false;
  let lastSerialized = "";

  function reportStorageError(error: unknown) {
    console.error("Unable to persist or restore workspaces:", error);
    const detail = error instanceof Error ? error.message : String(error);
    if (browserWorkspaceStorage.localError.value !== detail) {
      showAppAlert(t("webWorkspace.storageError", { error: detail }));
    }
    browserWorkspaceStorage.localError.value = detail;
  }

  const activeWorkspaceId = ref<string>(
    defaultWorkspaces[0]?.id || "default-ws",
  );

  function hydratePersistedState() {
    try {
      const savedData = localStorage.getItem(STORAGE_KEY);
      const parsed = JSON.parse(savedData || JSON.stringify(defaultWorkspaces));
      if (!isWorkspaceCollection(parsed)) {
        throw new Error(t("workspace.alert.invalidFile"));
      }

      if (Array.isArray(parsed) && parsed.length > 0) {
        const claimedProjectPaths = new Set<string>();
        for (const workspace of parsed) {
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
      lastSerialized = savedData || JSON.stringify(workspaces.value);
      if (!desktop) void saveBrowserWorkspaceBackup(workspaces.value);
    } catch (error) {
      // Preserve unreadable storage and recovery copies until the user makes an edit.
      lastSerialized = JSON.stringify(workspaces.value);
      reportStorageError(error);
    } finally {
      hydrated = true;
    }
  }

  onMounted(() => {
    hydratePersistedState();
  });

  watch(activeWorkspaceId, (newId) => {
    if (!hydrated) return;
    try {
      localStorage.setItem(ACTIVE_WORKSPACE_KEY, newId);
    } catch (error) {
      reportStorageError(error);
    }
  });

  watch(
    workspaces,
    (newValue) => {
      if (!hydrated) return;
      const serialized = JSON.stringify(newValue);
      if (serialized === lastSerialized) return;
      lastSerialized = serialized;
      try {
        localStorage.setItem(STORAGE_KEY, serialized);
        localStorage.setItem(ACTIVE_WORKSPACE_KEY, activeWorkspaceId.value);
        browserWorkspaceStorage.localError.value = "";
      } catch (error) {
        reportStorageError(error);
      }
      if (!desktop) void saveBrowserWorkspaceBackup(newValue);
    },
    { deep: true },
  );


  return { workspaces, activeWorkspaceId };
}
