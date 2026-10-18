import { invoke } from "@tauri-apps/api/core";
import { onMounted, onUnmounted, reactive, watch } from "vue";
import type { GitPanelEmit, GitPanelProps, GitWorkspaceStatus } from "../../../types/git/panel";
import { useGitCommands } from "./useGitCommands";
import { useGitRepositoryState } from "./useGitRepositoryState";

export function useGitRepository(props: GitPanelProps, emit: GitPanelEmit) {
  const state = useGitRepositoryState(props);
  const {
    repositoryStatus, commandOutput, expandedSections, isLoading,
    isRunningCommand, currentRoot,
  } = state;

  let statusRequestId = 0;
  let autoFetchTimer: number | undefined;
  const commands = useGitCommands(props, emit, state, refresh);
  const { reportGitStatus, fetchRemotes } = commands;

  async function refresh(autoFetch = false) {
    const requestId = ++statusRequestId;
    const workspaceId = props.workspace?.id;
    const rootPath = currentRoot.value;
    if (!workspaceId || !rootPath) {
      repositoryStatus.value = null;
      emit(
        "repository-status",
        workspaceId
          ? { workspaceId, isRepository: false, branch: "" }
          : null,
      );
      isLoading.value = false;
      return;
    }
    isLoading.value = true;
    let shouldFetch = false;
    try {
      const status = await invoke<GitWorkspaceStatus>(
        "git_workspace_status",
        { rootPath },
      );
      if (
        requestId === statusRequestId &&
        props.workspace?.id === workspaceId &&
        currentRoot.value === rootPath
      ) {
        repositoryStatus.value = status;
        emit("repository-status", {
          workspaceId,
          isRepository: status.isRepository,
          branch: status.branch,
        });
        shouldFetch = autoFetch && status.isRepository && status.hasRemote;
      }
    } catch (error) {
      if (
        requestId === statusRequestId &&
        props.workspace?.id === workspaceId &&
        currentRoot.value === rootPath
      ) {
        repositoryStatus.value = null;
        emit("repository-status", {
          workspaceId,
          isRepository: false,
          branch: "",
        });
        reportGitStatus(String(error), "error");
      }
    } finally {
      if (requestId === statusRequestId) isLoading.value = false;
    }
    if (
      shouldFetch &&
      requestId === statusRequestId &&
      props.workspace?.id === workspaceId &&
      currentRoot.value === rootPath &&
      !isRunningCommand.value
    ) {
      await fetchRemotes();
    }
  }

  function toggleSection(name: string) {
    const next = new Set(expandedSections.value);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    expandedSections.value = next;
  }

  function isSectionExpanded(name: string) {
    return expandedSections.value.has(name);
  }

  watch(
    () => [props.workspace?.id, currentRoot.value],
    () => {
      statusRequestId += 1;
      repositoryStatus.value = null;
      commandOutput.value = "";
      void refresh(true);
    },
    { immediate: true },
  );

  onMounted(() => {
    autoFetchTimer = window.setInterval(() => void refresh(true), 120_000);
  });
  onUnmounted(() => {
    if (autoFetchTimer !== undefined) window.clearInterval(autoFetchTimer);
    statusRequestId += 1;
  });

  return reactive({
    ...state,
    ...commands,
    refresh,
    toggleSection,
    isSectionExpanded,
  });
}

export type GitRepository = ReturnType<typeof useGitRepository>;
