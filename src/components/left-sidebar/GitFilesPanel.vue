<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../i18n";
import type { Workspace } from "../../types/sidebar";
import type { Tab } from "../../types/tab";
import {
  PhArrowClockwise,
  PhCaretDown,
  PhCaretRight,
  PhCheck,
  PhCopy,
  PhFile,
  PhFilePlus,
  PhFolderOpen,
  PhFolderPlus,
  PhFolderSimple,
  PhDotsThree,
  PhPencilSimple,
  PhScissors,
  PhTrash,
  PhX,
} from "@phosphor-icons/vue";

interface Entry {
  path: string;
  isDirectory: boolean;
}

interface TreeNode extends Entry {
  name: string;
  children: TreeNode[];
}

interface FileRow extends Entry {
  kind: "entry";
  label: string;
  depth: number;
  hasChildren: boolean;
}

interface CreateRow {
  kind: "create";
  path: string;
  depth: number;
  createKind: "file" | "directory";
}

type TreeRow = FileRow | CreateRow;

const props = defineProps<{
  workspace?: Workspace;
  tabs: Tab[];
  activeFilePath?: string;
}>();
const emit = defineEmits<{
  (event: "open-file", payload: { workspaceId: string; rootPath: string; path: string; content: string }): void;
  (event: "rename-file", payload: { workspaceId: string; oldPath: string; newPath: string }): void;
  (event: "repository-status", payload: { workspaceId: string; isRepository: boolean; branch: string }): void;
}>();
const { t } = useI18n();
const entries = ref<Entry[]>([]);
const selectedPath = ref("");
const clipboard = ref<{ path: string; cut: boolean } | null>(null);
const expandedPaths = ref(new Set<string>());
const contextMenuPath = ref("");
const creation = ref<{ kind: "file" | "directory"; parentPath: string } | null>(null);
const newEntryName = ref("");
const newEntryInput = ref<HTMLInputElement | null>(null);
const renamingPath = ref("");
const renameName = ref("");
const renameInput = ref<HTMLInputElement | null>(null);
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

const tree = computed(() => {
  const root: TreeNode[] = [];
  const nodes = new Map<string, TreeNode>();
  const sorted = [...entries.value].sort(
    (left, right) =>
      left.path.split("/").length - right.path.split("/").length ||
      left.path.localeCompare(right.path),
  );

  for (const entry of sorted) {
    const name = entry.path.split("/").pop() || entry.path;
    const node: TreeNode = { ...entry, name, children: [] };
    nodes.set(entry.path, node);
    const parentPath = entry.path.split("/").slice(0, -1).join("/");
    const parent = nodes.get(parentPath);
    if (parent?.isDirectory) parent.children.push(node);
    else root.push(node);
  }

  const sortNodes = (nodesToSort: TreeNode[]) => {
    nodesToSort.sort(
      (left, right) =>
        Number(right.isDirectory) - Number(left.isDirectory) ||
        left.name.localeCompare(right.name),
    );
    for (const node of nodesToSort) sortNodes(node.children);
  };
  sortNodes(root);
  return root;
});

const treeRows = computed<TreeRow[]>(() => {
  const rows: TreeRow[] = [];
  const createRowPath = (parent: string) => `create:${parent}`;
  const appendCreation = (parent: string, depth: number) => {
    if (creation.value?.parentPath === parent) {
      rows.push({
        kind: "create",
        path: createRowPath(parent),
        depth,
        createKind: creation.value.kind,
      });
    }
  };

  const visit = (nodes: TreeNode[], depth: number) => {
    for (const node of nodes) {
      const hasChildren = node.children.length > 0;
      rows.push({
        ...node,
        kind: "entry",
        label: node.name,
        depth,
        hasChildren,
      });
      if (node.isDirectory && expandedPaths.value.has(node.path)) {
        visit(node.children, depth + 1);
        appendCreation(node.path, depth + 1);
      }
    }
  };

  appendCreation("", 0);
  visit(tree.value, 0);
  return rows;
});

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
  void nextTick(() => newEntryInput.value?.focus());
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
  void nextTick(() => {
    renameInput.value?.focus();
    renameInput.value?.select();
  });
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
  if (!window.confirm(name)) return;
  if (!window.confirm(t("gitFiles.confirmDeleteAgain", { name: path }))) return;
  if (await operate("delete", path)) selectedPath.value = "";
  contextMenuPath.value = "";
}

function ensureActiveFileVisible(path: string | undefined) {
  if (!path) return;
  const parts = path.split("/");
  parts.pop();
  const next = new Set(expandedPaths.value);
  for (let index = 1; index <= parts.length; index += 1) {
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
  contextMenuPath.value = "";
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
</script>

<template>
  <section class="git-files-panel">
    <header class="git-files-header">
      <div class="git-files-title">
        <h2>{{ t("gitFiles.title") }}</h2>
        <p>{{ workspace?.name }}</p>
      </div>
      <div class="git-files-header-actions">
        <button type="button" :title="t('gitFiles.newFile')" @click="startCreating('file')">
          <PhFilePlus :size="16" />
        </button>
        <button type="button" :title="t('gitFiles.newFolder')" @click="startCreating('directory')">
          <PhFolderPlus :size="16" />
        </button>
        <button type="button" :title="t('git.refresh')" :disabled="loading" @click="refresh">
          <PhArrowClockwise :size="16" />
        </button>
      </div>
    </header>
    <p v-if="error" class="git-files-error">{{ error }}</p>
    <div class="git-files-tree">
      <template v-for="row in treeRows" :key="row.path">
        <div
          v-if="row.kind === 'create'"
          class="git-files-entry git-files-create-row"
          :style="{ paddingLeft: `${8 + row.depth * 14}px` }"
        >
          <PhFile v-if="row.createKind === 'file'" :size="15" />
          <PhFolderSimple v-else :size="15" />
          <input
            ref="newEntryInput"
            v-model="newEntryName"
            :aria-label="row.createKind === 'file' ? t('gitFiles.newFileName') : t('gitFiles.newFolderName')"
            :placeholder="row.createKind === 'file' ? t('gitFiles.newFileName') : t('gitFiles.newFolderName')"
            @keydown.enter.prevent="createEntry"
            @keydown.esc.prevent="cancelCreating"
          />
          <button type="button" :title="t('gitFiles.create')" @click="createEntry"><PhCheck :size="14" /></button>
          <button type="button" :title="t('common.cancel')" @click="cancelCreating"><PhX :size="14" /></button>
        </div>
        <div
          v-else-if="renamingPath === row.path"
          class="git-files-entry git-files-create-row"
          :style="{ paddingLeft: `${8 + row.depth * 14}px` }"
          @click.stop
        >
          <PhFolderSimple v-if="row.isDirectory" :size="15" />
          <PhFile v-else :size="15" />
          <input
            ref="renameInput"
            v-model="renameName"
            :aria-label="t('gitFiles.rename')"
            @keydown.enter.prevent="confirmRename"
            @keydown.esc.prevent="cancelRename"
          />
          <button type="button" :title="t('gitFiles.rename')" @click="confirmRename"><PhCheck :size="14" /></button>
          <button type="button" :title="t('common.cancel')" @click="cancelRename"><PhX :size="14" /></button>
        </div>
        <div
          v-else
          class="git-files-entry"
          :class="{
            selected: selectedPath === row.path,
            open: !row.isDirectory && openFilePaths.has(row.path),
            'active-document': !row.isDirectory && activeFilePath === row.path,
            cut: clipboard?.cut && clipboard.path === row.path,
          }"
          :style="{ paddingLeft: `${4 + row.depth * 14}px` }"
          :title="row.path"
          :aria-current="selectedPath === row.path ? 'true' : undefined"
          @click="selectEntry(row)"
          @dblclick="row.isDirectory ? toggleDirectory(row.path) : openFile(row)"
        >
          <button
            v-if="row.isDirectory"
            class="git-files-expander"
            type="button"
            :aria-label="expandedPaths.has(row.path) ? t('gitFiles.collapse') : t('gitFiles.expand')"
            @click.stop="toggleDirectory(row.path)"
          >
            <PhCaretDown v-if="expandedPaths.has(row.path)" :size="13" />
            <PhCaretRight v-else :size="13" />
          </button>
          <span v-else class="git-files-expander-spacer"></span>
          <PhFolderOpen v-if="row.isDirectory && expandedPaths.has(row.path)" :size="15" />
          <PhFolderSimple v-else-if="row.isDirectory" :size="15" />
          <PhFile v-else :size="15" />
          <span class="git-files-entry-name">{{ row.label }}</span>
          <span
            v-if="!row.isDirectory && openFilePaths.has(row.path)"
            class="git-files-open-indicator"
            :class="{ active: activeFilePath === row.path }"
            aria-hidden="true"
          ></span>
          <div class="git-files-context">
            <button
              class="git-files-context-trigger"
              type="button"
              :title="t('gitFiles.moreActions')"
              :aria-label="t('gitFiles.moreActions')"
              @click.stop="selectedPath = row.path; contextMenuPath = contextMenuPath === row.path ? '' : row.path"
            >
              <PhDotsThree :size="16" />
            </button>
            <div v-if="contextMenuPath === row.path" class="git-files-context-menu" @click.stop>
              <template v-if="row.isDirectory">
                <button type="button" @click="startCreating('file', row.path)">
                  <PhFilePlus :size="15" /> {{ t("gitFiles.newFile") }}
                </button>
                <button type="button" @click="startCreating('directory', row.path)">
                  <PhFolderPlus :size="15" /> {{ t("gitFiles.newFolder") }}
                </button>
                <div class="git-files-context-divider"></div>
              </template>
              <button type="button" @click="copyEntry(row.path, false)">
                <PhCopy :size="15" /> {{ t("gitFiles.copy") }}
              </button>
              <button type="button" @click="copyEntry(row.path, true)">
                <PhScissors :size="15" /> {{ t("gitFiles.cut") }}
              </button>
              <button type="button" :disabled="!clipboard" @click="paste">
                <PhFolderOpen :size="15" /> {{ t("gitFiles.paste") }}
              </button>
              <div class="git-files-context-divider"></div>
              <button type="button" @click="renameEntry(row.path)">
                <PhPencilSimple :size="15" /> {{ t("gitFiles.rename") }}
              </button>
              <button class="danger" type="button" @click="deleteEntry(row.path)">
                <PhTrash :size="15" /> {{ t("gitFiles.delete") }}
              </button>
            </div>
          </div>
        </div>
      </template>
      <p v-if="!treeRows.length && !loading" class="git-files-empty">{{ t("gitFiles.empty") }}</p>
    </div>
    <footer class="git-files-footer">
      <p class="git-files-hint">{{ t("gitFiles.doubleClickHint") }}</p>
      <p v-if="clipboard" class="git-files-clipboard">
        {{ clipboard.cut ? t("gitFiles.cutLabel") : t("gitFiles.copiedLabel") }}: {{ clipboard.path }}
      </p>
    </footer>
  </section>
</template>

<style scoped>
.git-files-panel { display:flex; flex-direction:column; height:100%; min-height:0; overflow:hidden; color:var(--text-primary); }
.git-files-header { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:10px 8px 8px 12px; border-bottom:1px solid var(--border-color); }
.git-files-title { min-width:0; }
.git-files-header h2 { margin:0; font-size:13px; }
.git-files-header p { overflow:hidden; margin:4px 0 0; color:var(--text-secondary); font-size:11px; text-overflow:ellipsis; white-space:nowrap; }
.git-files-header-actions { display:flex; flex:0 0 auto; gap:3px; }
.git-files-header-actions button,.git-files-create-row > button { display:grid; place-items:center; width:26px; height:26px; border:0; border-radius:4px; background:transparent; color:var(--text-secondary); cursor:pointer; }
.git-files-header-actions button:hover,.git-files-create-row > button:hover { background:var(--surface-secondary); color:var(--text-primary); }
.git-files-header-actions button:disabled { opacity:.5; cursor:default; }
.git-files-tree { flex:1 1 auto; min-height:0; overflow:auto; padding:5px 0; }
.git-files-entry { position:relative; display:flex; align-items:center; gap:4px; width:100%; min-height:25px; box-sizing:border-box; padding-right:4px; border:0; background:transparent; color:var(--text-primary); text-align:left; font:inherit; font-size:11px; cursor:pointer; user-select:none; -webkit-user-select:none; }
.git-files-entry:hover { background:var(--bg-hover); }
.git-files-entry.selected,.git-files-entry.active-document { background:var(--bg-hover); box-shadow:inset 2px 0 0 var(--accent-color); }
.git-files-entry.open .git-files-entry-name { font-weight:600; }
.git-files-open-indicator { flex:0 0 6px; width:6px; height:6px; border-radius:50%; background:var(--text-muted); }
.git-files-open-indicator.active { background:var(--accent-color); }
.git-files-entry.cut { opacity:.55; }
.git-files-expander,.git-files-expander-spacer { display:grid; flex:0 0 16px; place-items:center; width:16px; height:20px; padding:0; border:0; background:transparent; color:var(--text-secondary); }
.git-files-expander { cursor:pointer; }
.git-files-expander:hover { color:var(--text-primary); }
.git-files-entry-name { overflow:hidden; flex:1; min-width:0; text-overflow:ellipsis; white-space:nowrap; }
.git-files-context { position:relative; display:none; flex:0 0 22px; }
.git-files-entry:hover .git-files-context,.git-files-entry.selected .git-files-context,.git-files-context:has(.git-files-context-menu) { display:block; }
.git-files-context-trigger { display:grid; place-items:center; width:22px; height:21px; padding:0; border:0; border-radius:3px; background:transparent; color:var(--text-primary); cursor:pointer; }
.git-files-context-trigger:hover { background:var(--bg-hover); }
.git-files-context-menu { position:absolute; z-index:30; top:20px; right:0; display:flex; flex-direction:column; min-width:172px; padding:4px; border:1px solid var(--border-color); border-radius:5px; background:var(--surface-primary,var(--bg-card)); box-shadow:0 5px 18px rgba(0,0,0,.32); }
.git-files-context-menu button { display:flex; align-items:center; gap:8px; min-height:28px; padding:0 8px; border:0; border-radius:3px; background:transparent; color:var(--text-primary); text-align:left; font:inherit; font-size:11px; cursor:pointer; }
.git-files-context-menu button:hover:not(:disabled) { background:var(--surface-secondary); }
.git-files-context-menu button:disabled { opacity:.45; cursor:default; }
.git-files-context-menu button.danger { color:var(--error-color,#e66); }
.git-files-context-divider { height:1px; margin:4px 2px; background:var(--border-color); }
.git-files-create-row { gap:4px; color:var(--accent-color); }
.git-files-create-row input { flex:1; min-width:0; height:22px; padding:0 4px; border:1px solid var(--accent-color); border-radius:3px; outline:none; background:var(--surface-primary,var(--bg-card)); color:var(--text-primary); font:inherit; font-size:11px; user-select:text; -webkit-user-select:text; }
.git-files-create-row > button { width:20px; height:22px; }
.git-files-footer { flex:0 0 auto; padding:7px 10px; border-top:1px solid var(--border-color); color:var(--text-secondary); }
.git-files-footer p { margin:0; font-size:10px; line-height:1.4; overflow-wrap:anywhere; }
.git-files-footer .git-files-clipboard { margin-top:4px; color:var(--text-main,var(--text-primary)); }
.git-files-empty { margin:8px; color:var(--text-secondary); font-size:10px; }
.git-files-error { margin:8px; color:var(--error-color,#e66); font-size:11px; overflow-wrap:anywhere; }
</style>
