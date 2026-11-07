import { toRefs } from "vue";
import { useI18n } from "../../../i18n";
import { confirmAppAction } from "../../app/useAppConfirmations";

import type { GitRepository } from "./useGitRepository";
import type { GitDialog } from "./useGitActionDialog";
import type { GitActionOptions } from "./useGitActionOptions";

export function useGitBranchActions(repository: GitRepository, dialog: GitDialog, options: GitActionOptions) {
  const { t } = useI18n();
  const { branches, repositoryStatus, currentLocalBranch, canPublishCurrentBranch, commandOutput } = toRefs(repository);
  const { runGit, reportGitStatus } = repository;
  const { openGitActionDialog } = dialog;
  const { branchDialogOptions, getRemoteNames, reportMenuSetupError } = options;
  async function openBranchDialog(
    operation: "checkout" | "merge" | "rebase",
  ) {
    const options = branchDialogOptions(operation === "checkout");
    const available = operation === "checkout"
      ? options.filter((option) => !branches.value.find((branch) =>
        branch.name === option.value && branch.current,
      ))
      : options.filter((option) => option.value !== repositoryStatus.value?.branch);
    if (!available.length) {
      reportGitStatus(
        t(operation === "checkout" ? "git.menu.noCheckoutBranches" : "git.menu.noIntegrationBranches"),
        "error",
      );
      return;
    }
    const titleKey = ({
      checkout: "git.menu.checkout",
      merge: "git.menu.merge",
      rebase: "git.menu.rebase",
    } as const)[operation];
    openGitActionDialog(
      t(titleKey),
      t(titleKey),
      [{
        key: "branch",
        label: t("git.menu.branchNamePrompt"),
        value: available[0]?.value || "",
        options: available,
      }],
      async ({ branch }) => {
        if (operation === "checkout") {
          const target = branches.value.find((item) => item.name === branch);
          return await runGit(
            target?.remote ? ["switch", "--track", branch] : ["switch", branch],
          );
        } else {
          return await runGit([operation, branch]);
        }
      },
    );
  }

  async function openCreateBranchDialog(fromExisting = false) {
    const options = [
      { label: "HEAD", value: "HEAD" },
      ...branchDialogOptions(),
    ];
    openGitActionDialog(
      t(fromExisting ? "git.menu.createBranchFrom" : "git.createBranch"),
      t("git.createBranch"),
      [
        {
          key: "name",
          label: t("git.menu.newBranchPrompt"),
          value: "",
        },
        ...(fromExisting
          ? [{
              key: "startPoint",
              label: t("git.menu.branchStartPointPrompt"),
              value: repositoryStatus.value?.branch || "HEAD",
              options,
            }]
          : []),
      ],
      async ({ name, startPoint }) => {
        const branchName = name.trim();
        return await runGit([
          "switch",
          "--create",
          branchName,
          ...(fromExisting ? [startPoint || "HEAD"] : []),
        ]);
      },
    );
  }

  async function openRenameBranchDialog() {
    const localBranches = branchDialogOptions(false);
    if (!localBranches.length) {
      reportGitStatus(t("git.menu.noLocalBranches"), "error");
      return;
    }
    openGitActionDialog(
      t("git.menu.renameBranch"),
      t("git.menu.renameBranch"),
      [
        {
          key: "branch",
          label: t("git.menu.branchNamePrompt"),
          value: repositoryStatus.value?.branch || localBranches[0]?.value || "",
          options: localBranches,
        },
        { key: "newName", label: t("git.menu.renameBranchPrompt"), value: "" },
      ],
      async ({ branch, newName }) => {
        return await runGit(["branch", "-m", branch, newName]);
      },
    );
  }

  async function openDeleteBranchDialog() {
    const deletableBranches = branches.value
      .filter((branch) => !branch.remote && !branch.current)
      .map((branch) => ({ label: branch.name, value: branch.name }));
    if (!deletableBranches.length) {
      reportGitStatus(t("git.menu.noDeletableBranches"), "error");
      return;
    }
    openGitActionDialog(
      t("git.menu.deleteBranch"),
      t("git.menu.deleteBranch"),
      [{
        key: "branch",
        label: t("git.menu.deleteBranchPrompt"),
        value: deletableBranches[0].value,
        options: deletableBranches,
      }],
      async ({ branch }) => {
        if (
          !(await confirmAppAction(
            t("git.menu.deleteBranchConfirm", { name: branch }),
            { danger: true },
          ))
        ) return false;
        return await runGit(["branch", "-d", branch]);
      },
      undefined,
      true,
    );
  }

  async function openPublishBranchDialog() {
    const branchName = currentLocalBranch.value?.name;
    if (!branchName || !canPublishCurrentBranch.value) return;
    let remotes: string[];
    try {
      remotes = await getRemoteNames();
    } catch (error) {
      reportMenuSetupError(error);
      return;
    }
    if (!remotes.length) {
      reportGitStatus(t("git.menu.noRemotes"), "error");
      return;
    }
    openGitActionDialog(
      t("git.menu.publishBranch"),
      t("git.menu.publishBranch"),
      [{
        key: "remote",
        label: t("git.menu.remoteNamePrompt"),
        value: remotes[0],
        options: remotes.map((remote) => ({ label: remote, value: remote })),
      }],
      async ({ remote }) => {
        const current = currentLocalBranch.value;
        if (!current || current.name !== branchName || current.upstream) {
          commandOutput.value = t("git.menu.publishRequiresCurrentUnpublished");
          reportGitStatus(commandOutput.value, "error");
          return false;
        }
        return await runGit(["push", "--set-upstream", remote, current.name]);
      },
      t("git.menu.publishBranchDescription", { branch: branchName }),
    );
  }

  return { openBranchDialog, openCreateBranchDialog, openRenameBranchDialog, openDeleteBranchDialog, openPublishBranchDialog };
}
