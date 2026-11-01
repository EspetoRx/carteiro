import { toRefs } from "vue";
import { useI18n } from "../../../i18n";
import { confirmAppAction } from "../../app/useAppConfirmations";
import type { GitActionField } from "../../../types/git/panel";
import type { GitRepository } from "./useGitRepository";
import type { GitDialog } from "./useGitActionDialog";
import type { GitActionOptions } from "./useGitActionOptions";

export function useGitStashTagActions(repository: GitRepository, dialog: GitDialog, options: GitActionOptions) {
  const { t } = useI18n();
  
  const { runGit, reportGitStatus } = repository;
  const { openGitActionDialog } = dialog;
  const { branchDialogOptions, getRemoteNames, getStashOptions, getTagOptions, reportMenuSetupError } = options;
  async function openStashDialog(action: "apply" | "pop" | "drop") {
    let stashes: Array<{ label: string; value: string }>;
    try {
      stashes = await getStashOptions();
    } catch (error) {
      reportMenuSetupError(error);
      return;
    }
    if (!stashes.length) {
      reportGitStatus(t("git.menu.noStashes"), "error");
      return;
    }
    openGitActionDialog(
      t(action === "drop" ? "git.menu.dropStash" : action === "pop" ? "git.menu.popStash" : "git.menu.applyStash"),
      t(action === "drop" ? "git.menu.dropStash" : action === "pop" ? "git.menu.popStash" : "git.menu.applyStash"),
      [{
        key: "stash",
        label: t("git.menu.stashRefPrompt"),
        value: stashes[0].value,
        options: stashes,
      }],
      async ({ stash }) => {
        if (
          action === "drop" &&
          !(await confirmAppAction(
            t("git.menu.dropStashConfirm", { name: stash }),
            { danger: true },
          ))
        ) return false;
        return await runGit(["stash", action, stash]);
      },
      undefined,
      action === "drop",
    );
  }

  async function openDeleteTagDialog(remote = false) {
    let tags: Array<{ label: string; value: string }> = [];
    try {
      if (!remote) tags = await getTagOptions();
    } catch (error) {
      reportMenuSetupError(error);
      return;
    }
    if (!remote && !tags.length) {
      reportGitStatus(t("git.menu.noTags"), "error");
      return;
    }
    let remotes: string[] = [];
    try {
      if (remote) remotes = await getRemoteNames();
    } catch (error) {
      reportMenuSetupError(error);
      return;
    }
    if (remote && !remotes.length) {
      reportGitStatus(t("git.menu.noRemotes"), "error");
      return;
    }
    const fields: GitActionField[] = [
      ...(remote
        ? [{
            key: "remote",
            label: t("git.menu.remoteNamePrompt"),
            value: remotes[0],
            options: remotes.map((item) => ({ label: item, value: item })),
          }]
        : []),
      {
        key: "tag",
        label: remote ? t("git.menu.deleteRemoteTagPrompt") : t("git.menu.deleteTagPrompt"),
        value: tags[0]?.value || "",
        options: remote ? undefined : tags,
      },
    ];
    const title = t(remote ? "git.menu.deleteRemoteTag" : "git.menu.deleteTag");
    openGitActionDialog(title, title, fields, async ({ remote: remoteName, tag }) => {
      if (remote) {
        if (
          !(await confirmAppAction(
            t("git.menu.deleteRemoteTagConfirm", { name: `${remoteName}/${tag}` }),
            { danger: true },
          ))
        ) return false;
        return await runGit(["push", remoteName, `:refs/tags/${tag}`]);
      } else {
        if (
          !(await confirmAppAction(t("git.menu.deleteTagConfirm", { name: tag }), {
            danger: true,
          }))
        ) return false;
        return await runGit(["tag", "-d", tag]);
      }
    }, undefined, true);
  }

  async function openTagCreationDialog() {
    let tags: Array<{ label: string; value: string }>;
    try {
      tags = await getTagOptions();
    } catch (error) {
      reportMenuSetupError(error);
      return;
    }
    const branchesAndTags = [
      { label: "HEAD", value: "HEAD" },
      ...branchDialogOptions(),
      ...tags,
    ];
    openGitActionDialog(
      t("git.menu.createTag"),
      t("git.menu.createTag"),
      [
        { key: "tag", label: t("git.menu.tagNamePrompt"), value: "" },
        { key: "target", label: t("git.menu.tagTargetPrompt"), value: "HEAD", options: branchesAndTags },
      ],
      async ({ tag, target }) => {
        return await runGit(["tag", tag, target || "HEAD"]);
      },
    );
  }

  async function openStashCreationDialog(mode: "all" | "include-untracked" | "staged") {
    if (mode === "staged") {
      await runGit(["stash", "push", "--staged"]);
      return;
    }
    const fields: GitActionField[] = [
      { key: "message", label: t("git.menu.stashMessagePrompt"), value: "", optional: true },
    ];
    openGitActionDialog(
      t(mode === "all" ? "git.menu.stash" : "git.menu.stashIncludeUntracked"),
      t("git.menu.stash"),
      fields,
      async ({ message }) => {
        return await runGit([
          "stash",
          "push",
          ...(mode === "include-untracked" ? ["--include-untracked"] : []),
          ...(message ? ["-m", message] : []),
        ]);
      },
    );
  }

  async function discardStashes() {
    if (
      await confirmAppAction(t("git.menu.clearStashesConfirm"), {
        danger: true,
      })
    ) {
      await runGit(["stash", "clear"]);
    }
  }

  return { openStashDialog, openDeleteTagDialog, openTagCreationDialog, openStashCreationDialog, discardStashes };
}
