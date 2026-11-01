import { toRefs } from "vue";
import { useI18n } from "../../../i18n";
import { confirmAppAction } from "../../app/useAppConfirmations";
import type { GitActionField } from "../../../types/git/panel";
import type { GitRepository } from "./useGitRepository";
import type { GitDialog } from "./useGitActionDialog";
import type { GitActionOptions } from "./useGitActionOptions";

export function useGitRemoteActions(repository: GitRepository, dialog: GitDialog, options: GitActionOptions) {
  const { t } = useI18n();
  const { repositoryStatus } = toRefs(repository);
  const { runGit, reportGitStatus } = repository;
  const { openGitActionDialog } = dialog;
  const { branchDialogOptions, getRemoteNames, reportMenuSetupError } = options;
  async function openRemoteDialog(
    operation: "pull" | "push" | "delete-branch" | "add" | "remove" | "push-tags",
  ) {
    let remotes: string[];
    try {
      remotes = await getRemoteNames();
    } catch (error) {
      reportMenuSetupError(error);
      return;
    }
    if ((operation === "remove" || operation === "pull" || operation === "push" ||
        operation === "delete-branch" ||
        operation === "push-tags") && !remotes.length) {
      reportGitStatus(t("git.menu.noRemotes"), "error");
      return;
    }
    const remoteOptions = remotes.map((remote) => ({ label: remote, value: remote }));
    const fields: GitActionField[] = [];
    if (operation === "add") {
      fields.push(
        { key: "name", label: t("git.menu.remoteNamePrompt"), value: "origin" },
        { key: "url", label: t("git.menu.remoteUrlPrompt"), value: "" },
      );
    } else {
      fields.push({
        key: "remote",
        label: t("git.menu.remoteNamePrompt"),
        value: remotes[0] || "",
        options: remoteOptions,
      });
    }
    if (operation === "pull" || operation === "push") {
      const branchOptions = branchDialogOptions(false);
      fields.push({
        key: "branch",
        label: t("git.menu.branchNamePrompt"),
        value: repositoryStatus.value?.branch || branchOptions[0]?.value || "",
        options: branchOptions.length ? branchOptions : undefined,
      });
    } else if (operation === "delete-branch") {
      fields.push({
        key: "branch",
        label: t("git.menu.deleteRemoteBranchPrompt"),
        value: "",
      });
    }
    const titleKey = ({
      pull: "git.menu.pullFrom",
      push: "git.menu.pushTo",
      "delete-branch": "git.menu.deleteRemoteBranch",
      add: "git.menu.addRemote",
      remove: "git.menu.removeRemote",
      "push-tags": "git.menu.pushTags",
    } as const)[operation];
    openGitActionDialog(t(titleKey), t(titleKey), fields, async ({ remote, branch, name, url }) => {
      if (operation === "add") {
        return await runGit(["remote", "add", name, url]);
      } else if (operation === "remove") {
        if (
          !(await confirmAppAction(
            t("git.menu.removeRemoteConfirm", { name: remote }),
            { danger: true },
          ))
        ) return false;
        return await runGit(["remote", "remove", remote]);
      } else if (operation === "delete-branch") {
        if (
          !(await confirmAppAction(
            t("git.menu.deleteRemoteBranchConfirm", { name: `${remote}/${branch}` }),
            { danger: true },
          ))
        ) return false;
        return await runGit(["push", remote, "--delete", branch]);
      } else if (operation === "push-tags") {
        return await runGit(["push", remote, "--tags"]);
      } else {
        return await runGit([operation, remote, branch]);
      }
    }, undefined, operation === "remove" || operation === "delete-branch");
  }

  return { openRemoteDialog };
}
