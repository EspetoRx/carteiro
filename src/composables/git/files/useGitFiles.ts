import { invoke } from "@tauri-apps/api/core";
import { computed, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import type { Entry, FileRow, GitFilesEmit, GitFilesProps } from "../../../types/git/files";
import { useGitFileActions } from "./useGitFileActions";
import { useGitFileTree } from "./useGitFileTree";
import { useContextMenuDismissal } from "../../common/useContextMenuDismissal";

export function useGitFiles(props: GitFilesProps, emit: GitFilesEmit) {
  const entries = ref<Entry[]>([]);
  const selectedPath = ref("");

  const expandedPaths = ref(new Set<string>());
  const contextMenuPath = ref("");
  useContextMenuDismissal({
    isOpen: () => Boolean(contextMenuPath.value),
    close: () => {
      contextMenuPath.value = "";
    },
    menuSelector: ".git-files-context-menu",
  });
  const error = ref("");
  const loading = ref(false);
  const initializedExpansion = ref(false);
  const currentRoot = computed(() =>
    props.workspace?.projectPathSelected ? props.workspace.projectPath || "" : "",
  );

  const selectedEntry = computed(() =>
    entries.value.find((entry) => entry.path === selectedPath.value),
  );

  const openFilePaths = computed(
    () =>
      new Set(
        props.tabs
          .filter((tab) => tab.gitFileEditor?.workspaceId === props.workspace?.id)
          .map((tab) => tab.gitFileEditor!.path),
      ),
  );

  const parentPath = computed(() => {
    if (selectedEntry.value?.isDirectory) return selectedEntry.value.path;
    const parts = selectedPath.value.split("/");
    parts.pop();
    return parts.join("/");
  });
  const actions = useGitFileActions(props, emit, {
    entries, selectedPath, expandedPaths, contextMenuPath,
    error, currentRoot, parentPath, refresh,
  });
  const { clipboard, creation, cancelRename, copyEntry, paste } = actions;

  async function refresh() {
    const workspace = props.workspace;
    const rootPath = currentRoot.value;
    if (!workspace || !rootPath) {
      entries.value = [];
      return;
    }
    loading.value = true;
    error.value = "";
    try {
      entries.value = await invoke<Entry[]>("git_workspace_list_files", { rootPath });
      if (!initializedExpansion.value) {
        expandedPaths.value = new Set(
          entries.value.filter((entry) => entry.isDirectory).map((entry) => entry.path),
        );
        initializedExpansion.value = true;
      }
      if (selectedPath.value && !entries.value.some((entry) => entry.path === selectedPath.value)) {
        selectedPath.value = "";
      }
      const status = await invoke<{ isRepository: boolean; branch: string }>(
        "git_workspace_status",
        { rootPath },
      );
      emit("repository-status", {
        workspaceId: workspace.id,
        isRepository: status.isRepository,
        branch: status.branch,
      });
    } catch (cause) {
      error.value = String(cause);
    } finally {
      loading.value = false;
    }
  }

  async function openFile(entry: Entry) {
    if (entry.isDirectory || !props.workspace || !currentRoot.value) return;
    selectedPath.value = entry.path;
    contextMenuPath.value = "";
    error.value = "";
    try {
      const content = await invoke<string>("git_workspace_read_file", {
        rootPath: currentRoot.value,
        relativePath: entry.path,
      });
      emit("open-file", {
        workspaceId: props.workspace.id,
        rootPath: currentRoot.value,
        path: entry.path,
        content,
      });
    } catch (cause) {
      error.value = String(cause);
    }
  }

  function toggleDirectory(path: string) {
    const next = new Set(expandedPaths.value);
    if (next.has(path)) next.delete(path);
    else next.add(path);
    expandedPaths.value = next;
  }

  function selectEntry(entry: FileRow) {
    selectedPath.value = entry.path;
    contextMenuPath.value = "";
    if (entry.isDirectory && !expandedPaths.value.has(entry.path)) {
      toggleDirectory(entry.path);
    }
  }

  function ensureActiveFileVisible(path: string | undefined) {
    if (!path) return;
    const parts = path.split("/");
    parts.pop();
    const next = new Set(expandedPaths.value);
    for (let index = 1;index <= parts.length;index += 1) {
      next.add(parts.slice(0, index).join("/"));
    }
    expandedPaths.value = next;
  }

  function onDocumentClick(event: MouseEvent) {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest(".git-files-context")) {
      return;
    }
    if (!target.closest(".git-files-entry")) {
      selectedPath.value = "";
    }
  }

  function handleShortcut(event: KeyboardEvent) {
    if (!(event.metaKey || event.ctrlKey)) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("input, textarea, .monaco-editor")) return;
    if (event.key.toLowerCase() === "c" && selectedPath.value) {
      event.preventDefault();
      copyEntry(selectedPath.value, false);
    } else if (event.key.toLowerCase() === "x" && selectedPath.value) {
      event.preventDefault();
      copyEntry(selectedPath.value, true);
    } else if (event.key.toLowerCase() === "v") {
      event.preventDefault();
      void paste();
    }
  }
  const { treeRows } = useGitFileTree(entries, expandedPaths, creation);
  watch(
    () => props.activeFilePath,
    (path) => ensureActiveFileVisible(path),
    { immediate: true },
  );

  watch(
    () => [props.workspace?.id, currentRoot.value],
    () => {
      selectedPath.value = "";
      clipboard.value = null;
      expandedPaths.value = new Set();
      initializedExpansion.value = false;
      creation.value = null;
      cancelRename();
      void refresh();
    },
    { immediate: true },
  );

  onMounted(() => {
    window.addEventListener("keydown", handleShortcut);
    document.addEventListener("click", onDocumentClick);
  });
  onUnmounted(() => {
    window.removeEventListener("keydown", handleShortcut);
    document.removeEventListener("click", onDocumentClick);
  });

  return reactive({
    entries,
    selectedPath,
    ...actions,
    expandedPaths,
    contextMenuPath,
    error,
    loading,
    initializedExpansion,
    currentRoot,
    selectedEntry,
    openFilePaths,
    parentPath,
    refresh,
    openFile,
    toggleDirectory,
    selectEntry,
    ensureActiveFileVisible,
    onDocumentClick,
    handleShortcut,
    treeRows,
  });
}

export type GitFiles = ReturnType<typeof useGitFiles>;
