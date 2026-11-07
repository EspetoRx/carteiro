import { invoke } from "@tauri-apps/api/core";
import type { ComputedRef, Ref } from "vue";
import { ref } from "vue";
import { useI18n } from "../../../i18n";
import { confirmAppAction } from "../../app/useAppConfirmations";
import type { Entry, GitFilesEmit, GitFilesProps } from "../../../types/git/files";

export function useGitFileActions(props: GitFilesProps, emit: GitFilesEmit, context: {
  entries: Ref<Entry[]>;
  selectedPath: Ref<string>;
  expandedPaths: Ref<Set<string>>;
  contextMenuPath: Ref<string>;
  error: Ref<string>;
  currentRoot: ComputedRef<string>;
  parentPath: ComputedRef<string>;
  refresh: () => Promise<void>;
}) {
  const { t } = useI18n();
  const {
    entries,
    selectedPath,
    expandedPaths,
    contextMenuPath,
    error,
    currentRoot,
    parentPath,
    refresh,
  } = context;
  const clipboard = ref<{ path: string; cut: boolean } | null>(null);

  const creation = ref<{ kind: "file" | "directory"; parentPath: string } | null>(null);

  const newEntryName = ref("");

  const renamingPath = ref("");

  const renameName = ref("");

  function startCreating(kind: "file" | "directory", parent = parentPath.value) {
    if (!currentRoot.value) return;
    if (parent) {
      const next = new Set(expandedPaths.value);
      const parts = parent.split("/");
      for (let index = 1; index <= parts.length; index += 1) {
        next.add(parts.slice(0, index).join("/"));
      }
      expandedPaths.value = next;
    }
    contextMenuPath.value = "";
    creation.value = { kind, parentPath: parent };
    newEntryName.value = "";
  }

  function cancelCreating() {
    creation.value = null;
    newEntryName.value = "";
  }

  async function createEntry() {
    const draft = creation.value;
    if (!draft || !currentRoot.value) return;
    const name = newEntryName.value.trim();
    if (!name || /[\\/]/.test(name) || name === "." || name === "..") {
      error.value = t("gitFiles.invalidName");
      return;
    }
    const path = [draft.parentPath, name].filter(Boolean).join("/");
    error.value = "";
    try {
      await invoke("git_workspace_file_operation", {
        rootPath: currentRoot.value,
        operation: draft.kind === "file" ? "create_file" : "create_directory",
        relativePath: path,
        destinationPath: null,
      });
      if (draft.parentPath) {
        expandedPaths.value = new Set([...expandedPaths.value, draft.parentPath, path]);
      }
      creation.value = null;
      newEntryName.value = "";
      await refresh();
      selectedPath.value = path;
      if (draft.kind === "file" && props.workspace) {
        emit("open-file", {
          workspaceId: props.workspace.id,
          rootPath: currentRoot.value,
          path,
          content: "",
        });
      }
    } catch (cause) {
      error.value = String(cause);
    }
  }

  function copyEntry(path: string, cut: boolean) {
    selectedPath.value = path;
    clipboard.value = { path, cut };
    contextMenuPath.value = "";
  }

  async function operate(operation: string, relativePath: string, destinationPath?: string) {
    if (!currentRoot.value) return false;
    error.value = "";
    try {
      await invoke("git_workspace_file_operation", {
        rootPath: currentRoot.value,
        operation,
        relativePath,
        destinationPath: destinationPath || null,
      });
      await refresh();
      return true;
    } catch (cause) {
      error.value = String(cause);
      return false;
    }
  }

  async function paste() {
    if (!clipboard.value) return;
    const targetPath = [parentPath.value, clipboard.value.path.split("/").pop()]
      .filter(Boolean)
      .join("/");
    if (targetPath === clipboard.value.path) {
      error.value = t("gitFiles.samePath");
      return;
    }
    if (await operate(clipboard.value.cut ? "move" : "copy", clipboard.value.path, targetPath)) {
      selectedPath.value = targetPath;
      clipboard.value = null;
      if (entries.value.some((entry) => entry.path === targetPath && entry.isDirectory)) {
        expandedPaths.value = new Set([...expandedPaths.value, targetPath]);
      }
    }
    contextMenuPath.value = "";
  }

  async function renameEntry(path: string) {
    const entry = entries.value.find((item) => item.path === path);
    if (!entry) return;
    renamingPath.value = path;
    renameName.value = path.split("/").pop() || path;
    contextMenuPath.value = "";
  }

  function cancelRename() {
    renamingPath.value = "";
    renameName.value = "";
  }

  async function confirmRename() {
    const path = renamingPath.value;
    if (!path) return;
    const cleanName = renameName.value.trim();
    if (!cleanName || /[\\/]/.test(cleanName) || cleanName === "." || cleanName === "..") {
      error.value = t("gitFiles.invalidName");
      return;
    }
    if (cleanName === (path.split("/").pop() || path)) {
      cancelRename();
      return;
    }
    const destinationPath = [
      path.split("/").slice(0, -1).join("/"),
      cleanName,
    ].filter(Boolean).join("/");
    const renamed = await operate("move", path, destinationPath);
    if (renamed) {
      const nextExpanded = new Set<string>();
      for (const expandedPath of expandedPaths.value) {
        nextExpanded.add(
          expandedPath === path || expandedPath.startsWith(`${path}/`)
            ? `${destinationPath}${expandedPath.slice(path.length)}`
            : expandedPath,
        );
      }
      expandedPaths.value = nextExpanded;
      selectedPath.value = destinationPath;
      if (props.workspace) {
        emit("rename-file", {
          workspaceId: props.workspace.id,
          oldPath: path,
          newPath: destinationPath,
        });
      }
    }
    cancelRename();
  }

  async function deleteEntry(path: string) {
    const name = t("gitFiles.confirmDelete", { name: path });
    if (!(await confirmAppAction(name, { danger: true }))) return;
    if (
      !(await confirmAppAction(
        t("gitFiles.confirmDeleteAgain", { name: path }),
        { danger: true },
      ))
    ) return;
    if (await operate("delete", path)) selectedPath.value = "";
    contextMenuPath.value = "";
  }

  return {
    clipboard,
    creation,
    newEntryName,
    renamingPath,
    renameName,
    startCreating,
    cancelCreating,
    createEntry,
    copyEntry,
    operate,
    paste,
    renameEntry,
    cancelRename,
    confirmRename,
    deleteEntry,
  };
}
