import { invoke } from "@tauri-apps/api/core";
import { computed, ref, watch } from "vue";
import type { GitWorkspaceIntegrationOptions } from "../../../types/git/workspaceIntegration";
import { isDesktopRuntime } from "../../../utils/requests/httpTransport";

export function useGitWorkspaceStatus(options: GitWorkspaceIntegrationOptions) {

  const activeWorkspaceGitStatus = ref<{
    workspaceId: string;
    isRepository: boolean;
    branch: string;
  } | null>(null);

  const hasActiveGitRepository = computed(
    () =>
      activeWorkspaceGitStatus.value?.workspaceId ===
      options.activeWorkspaceId.value &&
      activeWorkspaceGitStatus.value.isRepository,
  );

  let activeWorkspaceGitStatusRequestId = 0;

  function updateActiveWorkspaceGitStatus(
    payload: {
      workspaceId: string;
      isRepository: boolean;
      branch: string;
    } | null,
  ) {
    if (payload && payload.workspaceId === options.activeWorkspaceId.value) {
      activeWorkspaceGitStatus.value = payload;
    }
  }

  async function refreshActiveWorkspaceGitStatus() {
    if (!isDesktopRuntime()) {
      activeWorkspaceGitStatus.value = null;
      return;
    }
    const requestId = ++activeWorkspaceGitStatusRequestId;
    const workspace = options.workspaces.value.find(
      (item) => item.id === options.activeWorkspaceId.value,
    );
    const rootPath =
      workspace?.projectPathSelected && workspace.projectPath
        ? workspace.projectPath
        : "";
    if (!workspace || !rootPath) {
      activeWorkspaceGitStatus.value = null;
      return;
    }
    try {
      const status = await invoke<{
        isRepository: boolean;
        branch: string;
      }>("git_workspace_status", { rootPath });
      if (
        requestId === activeWorkspaceGitStatusRequestId &&
        workspace.id === options.activeWorkspaceId.value &&
        rootPath === workspace.projectPath
      ) {
        activeWorkspaceGitStatus.value = {
          workspaceId: workspace.id,
          isRepository: status.isRepository,
          branch: status.branch,
        };
      }
    } catch (error) {
      if (requestId === activeWorkspaceGitStatusRequestId) {
        activeWorkspaceGitStatus.value = null;
        console.error("Unable to refresh active workspace Git status.", error);
      }
    }
  }

  watch(
    () => {
      const workspace = options.workspaces.value.find(
        (item) => item.id === options.activeWorkspaceId.value,
      );
      return [
        options.activeWorkspaceId.value,
        workspace?.projectPath || "",
        Boolean(workspace?.projectPathSelected),
      ];
    },
    () => void refreshActiveWorkspaceGitStatus(),
    { immediate: true },
  );

  return {
    activeWorkspaceGitStatus,
    hasActiveGitRepository,
    updateActiveWorkspaceGitStatus,
    refreshActiveWorkspaceGitStatus,
  };
}
