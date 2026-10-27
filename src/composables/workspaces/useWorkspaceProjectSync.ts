/**
 * Composable for synchronizing workspace projects.
 *
 * @param workspaces - A reactive reference to the list of workspaces.
 * @param onWorkspaceLoaded - Callback invoked when a workspace is successfully loaded.
 * @returns A function to stop watching the workspaces.
 *
 * src/composables/workspaces/useWorkspaceProjectSync.ts
 */
import { watch, type Ref } from "vue";
import { invoke, isTauri } from "@tauri-apps/api/core";
import type { Workspace } from "../../types/workspaces/workspace";
import {
  loadWorkspaceProject,
  syncWorkspaceProject,
} from "../../utils/workspaces/workspaceProject";

export function useWorkspaceProjectSync(
  workspaces: Ref<Workspace[]>,
  onWorkspaceLoaded: (workspace: Workspace) => void,
) {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const pending = new Map<string, Promise<void>>();
  const initializedPaths = new Map<string, string>();
  const loading = new Set<string>();
  const loadFailures = new Set<string>();
  const assigningRoots = new Set<string>();

  function ensureWorkspaceDirectory(workspace: Workspace) {
    if (
      !isTauri() ||
      workspace.projectPath ||
      assigningRoots.has(workspace.id)
    ) {
      return;
    }
    assigningRoots.add(workspace.id);
    void invoke<string>("get_workspace_project_directory", {
      workspaceId: workspace.id,
    })
      .then((projectPath) => {
        const currentWorkspace = workspaces.value.find(
          (item) => item.id === workspace.id,
        );
        if (currentWorkspace && !currentWorkspace.projectPath) {
          currentWorkspace.projectPath = projectPath;
        }
      })
      .catch((error) => {
        console.error(
          `Unable to create a local project folder for workspace "${workspace.name}".`,
          error,
        );
      })
      .finally(() => {
        assigningRoots.delete(workspace.id);
        const currentWorkspace = workspaces.value.find(
          (item) => item.id === workspace.id,
        );
        if (
          currentWorkspace &&
          currentWorkspace !== workspace &&
          !currentWorkspace.projectPath
        ) {
          ensureWorkspaceDirectory(currentWorkspace);
        }
      });
  }

  const stop = watch(
    workspaces,
    (currentWorkspaces) => {
      if (!isTauri()) return;
      for (const workspace of currentWorkspaces) {
        if (!workspace.projectPath) {
          ensureWorkspaceDirectory(workspace);
          continue;
        }
        const rootPath = workspace.projectPath;
        if (initializedPaths.get(workspace.id) !== workspace.projectPath) {
          initializedPaths.set(workspace.id, rootPath);
          if (workspace.projectInitialized) {
            loading.add(workspace.id);
            void loadWorkspaceProject(rootPath)
              .then(async (loadedWorkspace) => {
                if (workspace.projectPath === rootPath) {
                  loadedWorkspace.id = workspace.id;
                  loadedWorkspace.projectPathSelected =
                    workspace.projectPathSelected;
                  try {
                    await syncWorkspaceProject(loadedWorkspace);
                  } catch (error) {
                    console.error(
                      `Unable to update the generated README for workspace "${workspace.name}".`,
                      error,
                    );
                  }
                  onWorkspaceLoaded(loadedWorkspace);
                }
              })
              .catch((error) => {
                loadFailures.add(workspace.id);
                console.error(
                  `Unable to load workspace "${workspace.name}" from its project folder.`,
                  error,
                );
              })
              .finally(() => {
                loading.delete(workspace.id);
              });
            continue;
          }
        }
        if (loading.has(workspace.id) || loadFailures.has(workspace.id))
          continue;
        const existingTimer = timers.get(workspace.id);
        if (existingTimer) clearTimeout(existingTimer);
        timers.set(
          workspace.id,
          setTimeout(() => {
            timers.delete(workspace.id);
            const previous = pending.get(workspace.id) || Promise.resolve();
            const next = previous
              .catch(() => undefined)
              .then(() => {
                if (workspace.projectPath !== rootPath) return;
                return syncWorkspaceProject(workspace).then(() => {
                  workspace.projectInitialized = true;
                });
              });
            pending.set(workspace.id, next);
            void next
              .catch((error) => {
                console.error(
                  `Unable to synchronize workspace "${workspace.name}" to its project folder.`,
                  error,
                );
              })
              .finally(() => {
                if (pending.get(workspace.id) === next) {
                  pending.delete(workspace.id);
                }
              });
          }, 300),
        );
      }
    },
    { deep: true },
  );

  const stopSync = () => {
    stop();
    for (const timer of timers.values()) clearTimeout(timer);
    timers.clear();
  };
  const markWorkspaceLoaded = (workspaceId: string, rootPath: string) => {
    loadFailures.delete(workspaceId);
    initializedPaths.set(workspaceId, rootPath);
  };
  return { stop: stopSync, markWorkspaceLoaded };
}
