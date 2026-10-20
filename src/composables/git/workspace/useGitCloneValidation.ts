import { invoke } from "@tauri-apps/api/core";

export type GitCloneDestinationError =
  | "invalid_folder_name"
  | "parent_not_reachable"
  | "target_exists"
  | "validation_failed";

export async function validateGitCloneDestination(
  parentPath: string,
  folderName: string,
): Promise<GitCloneDestinationError | null> {
  try {
    await invoke("git_validate_clone_destination", {
      parentPath,
      folderName,
    });
    return null;
  } catch (cause) {
    const message = String(cause);
    if (
      message.includes("invalid_folder_name") ||
      message.includes("parent_not_reachable") ||
      message.includes("target_exists")
    ) {
      return message.match(
        /invalid_folder_name|parent_not_reachable|target_exists/,
      )![0] as GitCloneDestinationError;
    }
    return "validation_failed";
  }
}
