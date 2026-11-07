import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../../i18n";
import { showAppAlert } from "../../app/useAppAlerts";
import type { GitWorkspaceIntegrationOptions } from "../../../types/git/workspaceIntegration";
import {
  loadWorkspaceProject,
  syncWorkspaceProject,
} from "../../../utils/workspaces/workspaceProject";

export function useGitWorkspaceClone(
  options: GitWorkspaceIntegrationOptions,
  refreshActiveWorkspaceGitStatus: () => Promise<void>,
) {
  const { t } = useI18n();

  function uniqueWorkspaceName(name: string) {
    const baseName = name.trim() || "Git Workspace";
    let candidate = baseName;
    let suffix = 2;
    const existingNames = new Set(
      options.workspaces.value.map((workspace) =>
        workspace.name.trim().toLowerCase(),
      ),
    );
    while (existingNames.has(candidate.toLowerCase())) {
      candidate = `${baseName} (${suffix})`;
      suffix += 1;
    }
    return candidate;
  }

  async function handleGitRepositoryCloned(payload: {
    path: string;
    name: string;
  }) {
    try {
      const files = await invoke<
        Array<{ path: string; isDirectory: boolean }>
      >("git_workspace_list_files", { rootPath: payload.path });
      const hasManifest = files.some(
        (file) => file.path === "workspace.cwsk" && !file.isDirectory,
      );

      if (hasManifest) {
        try {
          const importedWorkspace = await loadWorkspaceProject(payload.path);
          if (
            options.workspaces.value.some(
              (workspace) => workspace.id === importedWorkspace.id,
            )
          ) {
            const originalWorkspaceId = importedWorkspace.id;
            const clonedWorkspaceId = `ws-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            await invoke("git_workspace_rebind_project", {
              rootPath: payload.path,
              expectedWorkspaceId: originalWorkspaceId,
              newWorkspaceId: clonedWorkspaceId,
            });
            importedWorkspace.id = clonedWorkspaceId;
          }
          options.handleImportWorkspace(importedWorkspace);
          await refreshActiveWorkspaceGitStatus();
          return;
        } catch (error) {
          console.error(
            "Unable to load the cloned Carteiro workspace manifest.",
            error,
          );
          const workspaceName = uniqueWorkspaceName(payload.name);
          if (!options.handleCreateWorkspace(workspaceName)) {
            throw new Error(
              "Unable to create a workspace for the cloned repository.",
            );
          }
          const workspace = options.workspaces.value.find(
            (item) => item.id === options.activeWorkspaceId.value,
          );
          if (!workspace)
            throw new Error("The new workspace could not be found.");
          workspace.projectPath = payload.path;
          workspace.projectPathSelected = true;
          workspace.projectInitialized = true;
          await refreshActiveWorkspaceGitStatus();
          showAppAlert(
            t("git.alert.cloneWorkspaceManifest", {
              error: String(error),
            }),
          );
          return;
        }
      }

      const workspaceName = uniqueWorkspaceName(payload.name);
      if (!options.handleCreateWorkspace(workspaceName)) {
        throw new Error(
          "Unable to create a workspace for the cloned repository.",
        );
      }
      const workspace = options.workspaces.value.find(
        (item) => item.id === options.activeWorkspaceId.value,
      );
      if (!workspace) throw new Error("The new workspace could not be found.");
      workspace.projectPath = payload.path;
      workspace.projectPathSelected = true;
      workspace.projectInitialized = false;
      try {
        await syncWorkspaceProject(workspace);
        workspace.projectInitialized = true;
      } catch (error) {
        console.error(
          "The cloned repository is connected, but project files could not be initialized.",
          error,
        );
        showAppAlert(
          t("git.alert.cloneInitialize", { error: String(error) }),
        );
      }
      await refreshActiveWorkspaceGitStatus();
    } catch (error) {
      console.error(
        "Unable to create a workspace from the cloned Git repository.",
        error,
      );
      showAppAlert(
        t("git.alert.cloneConnect", { error: String(error) }),
      );
    }
  }

  return { handleGitRepositoryCloned };
}
