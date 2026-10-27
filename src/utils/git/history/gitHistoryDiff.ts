import { invoke } from "@tauri-apps/api/core";
import type { GitCommit } from "../../../types/git/history";

export async function getGitHistoryDiff(rootPath: string, commit: GitCommit, path: string) {
  const parentOutput = await invoke<string>("git_workspace_command", {
    rootPath,
    args: ["rev-list", "--parents", "-n", "1", commit.hash],
  });
  const parentHash = parentOutput.trim().split(/\s+/)[1];
  const diffArgs = [
    "diff-tree",
    "--no-commit-id",
    "--name-status",
    "-r",
    "--find-renames",
    "-z",
  ];
  if (parentHash) diffArgs.push(parentHash, commit.hash);
  else diffArgs.push("--root", commit.hash);
  const statusOutput = await invoke<string>("git_workspace_command", {
    rootPath,
    args: diffArgs,
  });
  const fields = statusOutput.split("\0").filter(Boolean);
  const changedPaths: Array<{ status: string; oldPath: string; newPath: string }> = [];
  for (let index = 0; index < fields.length;) {
    const status = fields[index++];
    if (status.startsWith("R") || status.startsWith("C")) {
      const oldPath = fields[index++] || "";
      const newPath = fields[index++] || oldPath;
      changedPaths.push({ status, oldPath, newPath });
    } else {
      const changedPath = fields[index++] || "";
      changedPaths.push({
        status,
        oldPath: changedPath,
        newPath: changedPath,
      });
    }
  }
  const changedFile =
    changedPaths.find(
      (file) => file.oldPath === path || file.newPath === path,
    ) ?? (changedPaths.length === 1 ? changedPaths[0] : undefined);
  if (!changedFile) {
    throw new Error(`Could not find ${path} in commit ${commit.shortHash}.`);
  }

  const oldPath = changedFile.oldPath;
  const newPath = changedFile.newPath;
  const isAdded = changedFile.status === "A";
  const isDeleted = changedFile.status === "D";
  const [original, modified] = await Promise.all([
    isAdded || !parentHash
      ? Promise.resolve("")
      : invoke<string>("git_workspace_command", {
          rootPath,
          args: ["show", `${parentHash}:${oldPath}`],
        }),
    isDeleted
      ? Promise.resolve("")
      : invoke<string>("git_workspace_command", {
          rootPath,
          args: ["show", `${commit.hash}:${newPath}`],
        }),
  ]);
  return { original, modified, parentHash: parentHash || null };
}
