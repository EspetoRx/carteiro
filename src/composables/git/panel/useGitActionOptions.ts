import { toRefs } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../../i18n";
import type { GitRepository } from "./useGitRepository";

export function useGitActionOptions(repository: GitRepository) {
  const { t } = useI18n();
  const { branches, currentRoot, commandOutput } = toRefs(repository);
  const { logGit, reportGitStatus } = repository;
  function branchDialogOptions(includeRemote = true) {
    return branches.value
      .filter((branch) => includeRemote || !branch.remote)
      .map((branch) => ({
        label: `${branch.remote ? `${t("git.menu.remoteBranchPrefix")} ` : ""}${branch.name}${branch.current ? ` (${t("git.currentBranch")})` : ""}`,
        value: branch.name,
      }));
  }

  async function getRemoteNames() {
    const output = await invoke<string>("git_workspace_command", {
      rootPath: currentRoot.value,
      args: ["remote"],
    });
    return output.split(/\r?\n/).map((remote) => remote.trim()).filter(Boolean);
  }

  async function getStashOptions() {
    const output = await invoke<string>("git_workspace_command", {
      rootPath: currentRoot.value,
      args: ["stash", "list", "--format=%gd%x09%gs"],
    });
    return output.split(/\r?\n/).filter(Boolean).map((line) => {
      const [ref = "", subject = ""] = line.split("\t");
      return { label: `${ref} — ${subject}`, value: ref };
    });
  }

  async function getTagOptions() {
    const output = await invoke<string>("git_workspace_command", {
      rootPath: currentRoot.value,
      args: ["tag", "--list"],
    });
    return output.split(/\r?\n/).map((tag) => tag.trim()).filter(Boolean)
      .map((tag) => ({ label: tag, value: tag }));
  }

  function reportMenuSetupError(error: unknown) {
    commandOutput.value = String(error);
    logGit("error", "git menu", commandOutput.value);
    reportGitStatus(commandOutput.value, "error");
  }

  return { branchDialogOptions, getRemoteNames, getStashOptions, getTagOptions, reportMenuSetupError };
}

export type GitActionOptions = ReturnType<typeof useGitActionOptions>;
