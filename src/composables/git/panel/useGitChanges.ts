import { computed, onUnmounted, reactive, ref, toRefs } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../../i18n";
import { showAppAlert } from "../../app/useAppAlerts";
import { confirmAppAction } from "../../app/useAppConfirmations";
import { loadWorkspaceProject } from "../../../utils/workspaces/workspaceProject";
import type { GitPanelProps, GitPanelEmit, CommitAction, ChangedFile } from "../../../types/git/panel";
import type { GitRepository } from "./useGitRepository";

export function useGitChanges(props: GitPanelProps, emit: GitPanelEmit, repository: GitRepository) {
  const { t } = useI18n();
  const { currentRoot, commandOutput, repositoryStatus, stagedFiles, unstagedFiles, changedFiles, commits, isRunningCommand, expandedSections } = toRefs(repository);
  const { runGit, refresh, logGit, reportGitStatus, isSectionExpanded, toggleSection } = repository;
  let commitMessageHighlightTimer: number | undefined;
  const commitMessage = ref("");
  const selectedFiles = ref(new Set<string>());
  const selectedCommitAction = ref<CommitAction | null>(null);
  const isCommitActionMenuOpen = ref(false);
  const commitMessageInput = ref<HTMLTextAreaElement | null>(null);
  const isCommitMessageHighlighted = ref(false);
  const activeCommitAction = computed<CommitAction>(
    () =>
      selectedCommitAction.value ??
      (!stagedFiles.value.length && unstagedFiles.value.length
        ? "stage-all"
        : changedFiles.value.length
        ? repositoryStatus.value?.hasRemote
          ? "commit-push"
          : "commit"
        : repositoryStatus.value?.hasRemote
          ? "sync"
          : "commit"),
  );

  const commitActionLabelKey = computed(() => {
    switch (activeCommitAction.value) {
      case "stage-all":
        return "git.menu.stageAllChanges";
      case "commit":
        return "git.commit";
      case "amend":
        return "git.menu.amend";
      case "commit-push":
        return "git.menu.commitAndPush";
      case "sync":
        return "git.menu.synchronize";
    }
  });

  const selectedUnstagedFiles = computed(() =>
    unstagedFiles.value
      .filter((file) => selectedFiles.value.has(`unstaged:${file.path}`))
      .map((file) => file.path),
  );

  const selectedStagedFiles = computed(() =>
    stagedFiles.value
      .filter((file) => selectedFiles.value.has(`staged:${file.path}`))
      .map((file) => file.path),
  );

  function promptGitValue(label: string, initialValue = "") {
    const value = window.prompt(label, initialValue)?.trim();
    return value || null;
  }

  async function commitWithOptions(
    options: { amend?: boolean; noVerify?: boolean; sign?: boolean; includeAll?: boolean } = {},
  ) {
    if (options.includeAll ? !changedFiles.value.length : !stagedFiles.value.length) {
      return;
    }
    const message = commitMessage.value.trim();
    if (!message) {
      showAppAlert(t("git.alert.commitMessageRequired"));
      focusCommitMessage(true);
      return;
    }

    if (options.includeAll && !(await runGit(["add", "--all"]))) return;
    const args = ["commit"];
    if (options.amend) args.push("--amend");
    if (options.noVerify) args.push("--no-verify");
    if (options.sign) args.push("-S");
    args.push("-m", message);
    if (await runGit(args)) commitMessage.value = "";
  }

  function toggleSelectedFile(group: "staged" | "unstaged", path: string) {
    const next = new Set(selectedFiles.value);
    const key = `${group}:${path}`;
    if (next.has(key)) next.delete(key);
    else next.add(key);
    selectedFiles.value = next;
  }

  function isFileSelected(group: "staged" | "unstaged", path: string) {
    return selectedFiles.value.has(`${group}:${path}`);
  }

  async function stageFiles(paths: string[]) {
    if (!paths.length) return;
    if (await runGit(["add", "--", ...paths])) {
      const next = new Set(selectedFiles.value);
      paths.forEach((path) => next.delete(`unstaged:${path}`));
      selectedFiles.value = next;
    }
  }

  async function unstageFiles(paths: string[]) {
    if (!paths.length) return;
    if (await runGit(["restore", "--staged", "--", ...paths])) {
      const next = new Set(selectedFiles.value);
      paths.forEach((path) => next.delete(`staged:${path}`));
      selectedFiles.value = next;
    }
  }

  async function runSynchronize() {
    const pulled = await runGit(["pull"]);
    if (pulled) await runGit(["push"]);
  }

  async function runCommitAction() {
    const action = activeCommitAction.value;
    if (action === "stage-all") {
      await stageAllChanges();
      return;
    }
    if (action === "sync") {
      await runSynchronize();
      return;
    }
    if (!stagedFiles.value.length) {
      if (unstagedFiles.value.length) {
        commandOutput.value = t("git.stageFilesBeforeCommit");
        reportGitStatus(commandOutput.value, "error");
        expandedSections.value = new Set([...expandedSections.value, "changes", "working-tree"]);
      }
      return;
    }

    const message =
      commitMessage.value.trim() ||
      promptGitValue(t("git.menu.commitMessagePrompt"));
    if (!message) return;

    const args = ["commit"];
    if (action === "amend") args.push("--amend");
    args.push("-m", message);
    if (!(await runGit(args))) return;

    commitMessage.value = "";
    selectedCommitAction.value = null;
    if (action === "commit-push") await runGit(["push"]);
  }

  function selectCommitAction(action: CommitAction) {
    selectedCommitAction.value = action;
    isCommitActionMenuOpen.value = false;
  }

  async function undoLastCommit() {
    if (
      commits.value.length &&
      await confirmAppAction(t("git.menu.undoLastCommitConfirm"))
    ) {
      await runGit(["reset", "--soft", "HEAD~1"]);
    }
  }

  function focusCommitMessage(highlight = false) {
    if (!isSectionExpanded("changes")) toggleSection("changes");
    requestAnimationFrame(() => {
      const input = commitMessageInput.value;
      input?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      input?.focus();
      input?.setSelectionRange(input.value.length, input.value.length);
      if (highlight) {
        isCommitMessageHighlighted.value = true;
        if (commitMessageHighlightTimer !== undefined) {
          window.clearTimeout(commitMessageHighlightTimer);
        }
        commitMessageHighlightTimer = window.setTimeout(() => {
          isCommitMessageHighlighted.value = false;
          commitMessageHighlightTimer = undefined;
        }, 1800);
      }
    });
  }

  function discardCommands(file: ChangedFile): string[][] {
    const pathspec = `:(literal)${file.path}`;
    if (file.code === "??") return [["clean", "-fd", "--", pathspec]];
    if (!commits.value.length) {
      return [
        ["reset", "--", pathspec],
        ["clean", "-fd", "--", pathspec],
      ];
    }
    return [["restore", "--source=HEAD", "--staged", "--worktree", "--", pathspec]];
  }

  async function runDiscardCommands(commands: string[][]): Promise<boolean> {
    if (!currentRoot.value || isRunningCommand.value) return false;
    const rootPath = currentRoot.value;
    isRunningCommand.value = true;
    commandOutput.value = "";
    let succeeded = false;
    try {
      for (const args of commands) {
        const command = `git ${args.join(" ")}`;
        logGit("trace", command, t("git.output.commandStarted"));
        const output = await invoke<string>("git_workspace_command", { rootPath, args });
        if (output) logGit("debug", command, output);
      }
      commandOutput.value = t("git.discardSucceeded");
      logGit("info", commands.map((args) => `git ${args.join(" ")}`).join(" && "), commandOutput.value);
      succeeded = true;
      if (props.workspace) {
        try {
          const loadedWorkspace = await loadWorkspaceProject(rootPath);
          emit("reload-workspace", loadedWorkspace);
        } catch (error) {
          commandOutput.value = `${t("git.reloadFailed")}: ${String(error)}`;
          logGit("error", "git refresh workspace", commandOutput.value);
          succeeded = false;
        }
      }
      return true;
    } catch (error) {
      commandOutput.value = String(error);
      logGit("error", commands.map((args) => `git ${args.join(" ")}`).join(" && "), commandOutput.value);
      return false;
    } finally {
      await refresh();
      isRunningCommand.value = false;
      reportGitStatus(
        succeeded ? t("git.discardSucceeded") : commandOutput.value || t("git.commandFailed"),
        succeeded ? "success" : "error",
      );
    }
  }

  async function discardChange(file: ChangedFile) {
    const confirmed = await confirmAppAction(
      t("git.confirmDiscardFile", { path: file.path }),
      { danger: true },
    );
    if (!confirmed || !currentRoot.value || isRunningCommand.value) return;

    await runDiscardCommands(discardCommands(file));
  }

  async function discardAllChanges() {
    if (
      !changedFiles.value.length ||
      isRunningCommand.value ||
      !(await confirmAppAction(t("git.confirmDiscardAll"), { danger: true }))
    ) {
      return;
    }

    const filesToDiscard = [...changedFiles.value];
    await runDiscardCommands(filesToDiscard.flatMap(discardCommands));
  }

  async function stageAllChanges() {
    await stageFiles(unstagedFiles.value.map((file) => file.path));
  }

  async function unstageAllChanges() {
    await unstageFiles(stagedFiles.value.map((file) => file.path));
  }
  onUnmounted(() => {
    if (commitMessageHighlightTimer !== undefined) window.clearTimeout(commitMessageHighlightTimer);
  });

  return reactive({
    commitMessage,
    selectedFiles,
    selectedCommitAction,
    isCommitActionMenuOpen,
    commitMessageInput,
    isCommitMessageHighlighted,
    activeCommitAction,
    commitActionLabelKey,
    selectedUnstagedFiles,
    selectedStagedFiles,
    promptGitValue,
    commitWithOptions,
    toggleSelectedFile,
    isFileSelected,
    stageFiles,
    unstageFiles,
    runSynchronize,
    runCommitAction,
    selectCommitAction,
    undoLastCommit,
    focusCommitMessage,
    discardCommands,
    runDiscardCommands,
    discardChange,
    discardAllChanges,
    stageAllChanges,
    unstageAllChanges,
  });
}

export type GitChanges = ReturnType<typeof useGitChanges>;
