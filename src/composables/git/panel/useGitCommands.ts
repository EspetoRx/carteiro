import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../../i18n";
import type { GitFileDiff, GitLogLevel, GitPanelEmit, GitPanelProps } from "../../../types/git/panel";
import { loadWorkspaceProject, syncWorkspaceProject } from "../../../utils/workspaces/workspaceProject";
import type { useGitRepositoryState } from "./useGitRepositoryState";

export function useGitCommands(
  props: GitPanelProps,
  emit: GitPanelEmit,
  state: ReturnType<typeof useGitRepositoryState>,
  refresh: (autoFetch?: boolean) => Promise<void>,
) {
  const { t } = useI18n();
  const { currentRoot, commandOutput, commandInput, repositoryStatus, isRunningCommand } = state;
  const gitLogLevelOrder: GitLogLevel[] = ["trace", "debug", "info", "warn", "error", "off"];

  function logGit(
    level: Exclude<GitLogLevel, "off">,
    command: string,
    message: string,
  ) {
    if (
      props.gitLogLevel === "off" ||
      gitLogLevelOrder.indexOf(level) < gitLogLevelOrder.indexOf(props.gitLogLevel)
    ) {
      return;
    }
    emit("git-output", {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      timestamp: Date.now(),
      level,
      command,
      message,
    });
  }

  function reportGitStatus(message: string, state: "success" | "error") {
    emit("git-status", { message, state });
  }

  async function chooseWorkspaceFolder() {
    const workspaceId = props.workspace?.id;
    if (!workspaceId) return;
    const { open } = await import("@tauri-apps/plugin-dialog");
    const selected = await open({ directory: true, multiple: false });
    if (typeof selected !== "string") return;
    emit("update-project-path", {
      workspaceId,
      path: selected,
    });
  }

  async function reloadFromDisk() {
    if (!currentRoot.value) return;
    try {
      const workspace = await loadWorkspaceProject(currentRoot.value);
      if (workspace.id !== props.workspace?.id) {
        throw new Error(t("git.differentWorkspace"));
      }
      emit("reload-workspace", workspace);
      commandOutput.value = t("git.reloaded");
      reportGitStatus(commandOutput.value, "success");
    } catch (error) {
      commandOutput.value = String(error);
      reportGitStatus(commandOutput.value, "error");
    }
  }

  async function runGit(
    args: string[],
    options: { synchronize?: boolean; reloadWorkspace?: boolean } = {},
  ): Promise<boolean> {
    if (!currentRoot.value || isRunningCommand.value) return false;
    const command = `git ${args.join(" ")}`;
    logGit("trace", command, t("git.output.commandStarted"));
    const rootPath = currentRoot.value;
    const workspace = props.workspace;
    const synchronize = options.synchronize !== false;
    const reloadWorkspace = options.reloadWorkspace !== false;
    isRunningCommand.value = true;
    commandOutput.value = "";
    let commandStarted = false;
    let succeeded = false;
    try {
      if (synchronize && workspace) await syncWorkspaceProject(workspace);
      commandStarted = true;
      const output = await invoke<string>("git_workspace_command", {
        rootPath,
        args,
      });
      commandOutput.value = output || t("git.commandSucceeded");
      succeeded = true;
      if (output) {
        const outputLevel = /^\s*warning:/im.test(output) ? "warn" : "debug";
        logGit(outputLevel, command, output);
      }
      logGit("info", command, t("git.commandSucceeded"));
    } catch (error) {
      commandOutput.value = String(error);
      logGit("error", command, commandOutput.value);
    } finally {
      if (commandStarted && reloadWorkspace) {
        try {
          const loadedWorkspace = await loadWorkspaceProject(rootPath);
          emit("reload-workspace", loadedWorkspace);
        } catch (error) {
          commandOutput.value = [
            commandOutput.value,
            `${t("git.reloadFailed")}: ${String(error)}`,
          ]
            .filter(Boolean)
            .join("\n");
          logGit("error", command, commandOutput.value);
          succeeded = false;
        }
      }
      await refresh();
      isRunningCommand.value = false;
      reportGitStatus(
        succeeded ? t("git.commandSucceeded") : commandOutput.value || t("git.commandFailed"),
        succeeded ? "success" : "error",
      );
    }
    return succeeded;
  }

  async function fetchRemotes() {
    if (!repositoryStatus.value?.hasRemote || isRunningCommand.value) return;
    await runGit(
      ["fetch", "--all", "--prune"],
      { synchronize: false, reloadWorkspace: false },
    );
  }

  async function openChangeDiff(path: string) {
    if (!currentRoot.value) return;
    try {
      const diff = await invoke<GitFileDiff>("git_workspace_file_diff", {
        rootPath: currentRoot.value,
        relativePath: path,
      });
      if (!props.workspace) return;
      emit("open-git-diff", {
        path,
        ...diff,
        workspaceId: props.workspace.id,
      });
    } catch (error) {
      commandOutput.value = String(error);
      reportGitStatus(commandOutput.value, "error");
    }
  }

  function showHistory() {
    if (!props.workspace?.id || !currentRoot.value) return;
    emit("open-git-history", {
      workspaceId: props.workspace.id,
      rootPath: currentRoot.value,
    });
  }

  function tokenizeCommand(input: string): string[] {
    const args: string[] = [];
    let token = "";
    let quote = "";
    let escaped = false;
    for (const character of input.trim()) {
      if (escaped) {
        token += character;
        escaped = false;
      } else if (character === "\\" && quote !== "'") {
        escaped = true;
      } else if (quote) {
        if (character === quote) quote = "";
        else token += character;
      } else if (character === "'" || character === '"') {
        quote = character;
      } else if (/\s/.test(character)) {
        if (token) args.push(token);
        token = "";
      } else {
        token += character;
      }
    }
    if (escaped || quote) throw new Error(t("git.invalidCommandQuotes"));
    if (token) args.push(token);
    if (!args.length) throw new Error(t("git.commandRequired"));
    return args;
  }

  async function runCustomCommand() {
    try {
      await runGit(tokenizeCommand(commandInput.value));
    } catch (error) {
      commandOutput.value = String(error);
      reportGitStatus(commandOutput.value, "error");
    }
  }

  return {
    logGit,
    reportGitStatus,
    chooseWorkspaceFolder,
    reloadFromDisk,
    runGit,
    fetchRemotes,
    openChangeDiff,
    showHistory,
    tokenizeCommand,
    runCustomCommand,
  };
}
