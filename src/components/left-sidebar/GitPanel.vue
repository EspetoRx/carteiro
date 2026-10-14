<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type { Workspace } from "../../types/sidebar";
import { useI18n } from "../../i18n";
import {
  PhArrowClockwise,
  PhArrowDown,
  PhArrowUp,
  PhArrowUUpLeft,
  PhFile,
  PhFolderOpen,
  PhFolderSimple,
  PhFileText,
  PhGitBranch,
  PhPlus,
} from "@phosphor-icons/vue";
import {
  loadWorkspaceProject,
  syncWorkspaceProject,
} from "../../utils/workspaceProject";

interface GitWorkspaceStatus {
  isRepository: boolean;
  status: string;
  log: string;
  graph: string;
  branch: string;
  branches: string;
  upstream: string;
  tracking: string;
  hasRemote: boolean;
  files: string[];
}

interface GitBranch {
  name: string;
  current: boolean;
  upstream: string;
  tracking: string;
  hash: string;
  subject: string;
  remote: boolean;
}

interface ChangedFile {
  code: string;
  path: string;
}

interface GitFileDiff {
  original: string;
  modified: string;
}

const props = defineProps<{ workspace?: Workspace }>();
const emit = defineEmits<{
  (event: "update-project-path", payload: { workspaceId: string; path: string }): void;
  (event: "reload-workspace", workspace: Workspace): void;
  (event: "open-git-diff", payload: GitFileDiff & { path: string; workspaceId: string }): void;
  (event: "repository-status", payload: {
    workspaceId: string;
    isRepository: boolean;
    branch: string;
  } | null): void;
}>();
const { t } = useI18n();
const repositoryStatus = ref<GitWorkspaceStatus | null>(null);
const statusError = ref("");
const commandOutput = ref("");
const commandInput = ref("");
const commitMessage = ref("");
const newBranchName = ref("");
const selectedBranch = ref("");
const isLoading = ref(false);
const isRunningCommand = ref(false);
const lastFetchAt = ref("");
const currentRoot = computed(() =>
  props.workspace?.projectPathSelected ? props.workspace.projectPath || "" : "",
);
let statusRequestId = 0;
let autoFetchTimer: number | undefined;
const canInitialize = computed(() =>
  repositoryStatus.value !== null && !repositoryStatus.value.isRepository,
);
const changedFiles = computed<ChangedFile[]>(() =>
  (repositoryStatus.value?.status || "")
    .split("\n")
    .filter((line) => line.trim() && !line.startsWith("##"))
    .map((line) => ({ code: line.slice(0, 2), path: line.slice(3) })),
);
const commits = computed(() =>
  (repositoryStatus.value?.log || "")
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [hash = "", subject = "", author = ""] = line.split("\t");
      return { hash, subject, author };
    }),
);
const branches = computed<GitBranch[]>(() =>
    (repositoryStatus.value?.branches || "")
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [ref = "", head = "", upstream = "", tracking = "", hash = "", subject = ""] =
          line.split("\t");
        const remote = ref.startsWith("refs/remotes/");
        return {
          name: ref.replace(/^refs\/(heads|remotes)\//, ""),
          current: head === "*",
          upstream,
          tracking,
          hash,
          subject,
          remote,
        };
      })
      .filter((branch, _, allBranches) => {
        if (branch.remote && branch.name.endsWith("/HEAD")) return false;
        if (!branch.remote) return true;
        const localName = branch.name.slice(branch.name.indexOf("/") + 1);
        return !allBranches.some(
          (candidate) => !candidate.remote && candidate.name === localName,
        );
      }),
);
const fileTree = computed(() => {
    const entries: Array<{
      path: string;
      label: string;
      depth: number;
      directory: boolean;
    }> = [];
    const directories = new Set<string>();
    for (const path of [...(repositoryStatus.value?.files || [])].sort()) {
      const parts = path.split("/");
      for (let index = 1; index < parts.length; index += 1) {
        const directoryPath = parts.slice(0, index).join("/");
        if (directories.has(directoryPath)) continue;
        directories.add(directoryPath);
        entries.push({
          path: directoryPath,
          label: parts[index - 1],
          depth: index - 1,
          directory: true,
        });
      }
      entries.push({
        path,
        label: parts[parts.length - 1],
        depth: parts.length - 1,
        directory: false,
      });
    }
    return entries;
});
const trackingCounts = computed(() => {
    const [behind = "", ahead = ""] = (
      repositoryStatus.value?.tracking || ""
    ).split("\t");
    return { behind: Number(behind) || 0, ahead: Number(ahead) || 0 };
});

async function refresh(autoFetch = false) {
    const requestId = ++statusRequestId;
    const workspaceId = props.workspace?.id;
    const rootPath = currentRoot.value;
  if (!workspaceId || !rootPath) {
    repositoryStatus.value = null;
    emit(
      "repository-status",
      workspaceId
        ? { workspaceId, isRepository: false, branch: "" }
        : null,
    );
    statusError.value = "";
    isLoading.value = false;
    return;
  }
  isLoading.value = true;
  statusError.value = "";
  let shouldFetch = false;
  try {
    const status = await invoke<GitWorkspaceStatus>(
      "git_workspace_status",
      { rootPath },
    );
    if (
      requestId === statusRequestId &&
      props.workspace?.id === workspaceId &&
      currentRoot.value === rootPath
    ) {
      repositoryStatus.value = status;
      emit("repository-status", {
        workspaceId,
        isRepository: status.isRepository,
        branch: status.branch,
      });
      shouldFetch = autoFetch && status.isRepository && status.hasRemote;
      selectedBranch.value = `local:${status.branch}`;
    }
  } catch (error) {
    if (
      requestId === statusRequestId &&
      props.workspace?.id === workspaceId &&
      currentRoot.value === rootPath
    ) {
      repositoryStatus.value = null;
      emit("repository-status", {
        workspaceId,
        isRepository: false,
        branch: "",
      });
      statusError.value = String(error);
    }
  } finally {
    if (requestId === statusRequestId) isLoading.value = false;
  }
  if (
    shouldFetch &&
    requestId === statusRequestId &&
    props.workspace?.id === workspaceId &&
    currentRoot.value === rootPath &&
    !isRunningCommand.value
  ) {
    await fetchRemotes(true);
  }
}

async function createBranch() {
  const name = newBranchName.value.trim();
  if (!name) return;
  if (await runGit(["switch", "-c", name])) newBranchName.value = "";
}

async function chooseWorkspaceFolder() {
  const workspaceId = props.workspace?.id;
  if (!workspaceId) return;
  const selected = await open({ directory: true, multiple: false });
  if (typeof selected !== "string") return;
  emit("update-project-path", {
    workspaceId,
    path: selected,
  });
}

async function reloadFromDisk() {
  if (!currentRoot.value) return;
  try {
    const workspace = await loadWorkspaceProject(currentRoot.value);
    if (workspace.id !== props.workspace?.id) {
      throw new Error(t("git.differentWorkspace"));
    }
    emit("reload-workspace", workspace);
    commandOutput.value = t("git.reloaded");
  } catch (error) {
    commandOutput.value = String(error);
  }
}

async function runGit(
  args: string[],
  options: { synchronize?: boolean; reloadWorkspace?: boolean } = {},
): Promise<boolean> {
  if (!currentRoot.value || isRunningCommand.value) return false;
  const rootPath = currentRoot.value;
  const workspace = props.workspace;
  const synchronize = options.synchronize !== false;
  const reloadWorkspace = options.reloadWorkspace !== false;
  isRunningCommand.value = true;
  commandOutput.value = "";
  let commandStarted = false;
  let succeeded = false;
  try {
    if (synchronize && workspace) await syncWorkspaceProject(workspace);
    commandStarted = true;
    const output = await invoke<string>("git_workspace_command", {
      rootPath,
      args,
    });
    commandOutput.value = output || t("git.commandSucceeded");
    succeeded = true;
  } catch (error) {
    commandOutput.value = String(error);
  } finally {
    if (commandStarted && reloadWorkspace) {
      try {
        const loadedWorkspace = await loadWorkspaceProject(rootPath);
        emit("reload-workspace", loadedWorkspace);
      } catch (error) {
        commandOutput.value = [
          commandOutput.value,
          `${t("git.reloadFailed")}: ${String(error)}`,
        ]
          .filter(Boolean)
          .join("\n");
      }
    }
    await refresh();
    isRunningCommand.value = false;
  }
  return succeeded;
}

async function fetchRemotes(automatic = false) {
  if (!repositoryStatus.value?.hasRemote || isRunningCommand.value) return;
  const succeeded = await runGit(
    ["fetch", "--all", "--prune"],
    { synchronize: false, reloadWorkspace: false },
  );
  if (succeeded) {
    lastFetchAt.value = new Date().toLocaleTimeString();
  } else if (automatic) {
    statusError.value = commandOutput.value;
  }
}

async function switchBranch() {
  const branch = branches.value.find((item) => {
    const value = `${item.remote ? "remote" : "local"}:${item.name}`;
    return value === selectedBranch.value;
  });
  if (!branch || branch.current) return;
  if (branch.remote) {
    await runGit(["switch", "--track", branch.name]);
  } else {
    await runGit(["switch", "--", branch.name]);
  }
}

async function openChangeDiff(path: string) {
  if (!currentRoot.value) return;
  try {
    const diff = await invoke<GitFileDiff>("git_workspace_file_diff", {
      rootPath: currentRoot.value,
      relativePath: path,
    });
    if (!props.workspace) return;
    emit("open-git-diff", {
      path,
      ...diff,
      workspaceId: props.workspace.id,
    });
  } catch (error) {
    commandOutput.value = String(error);
  }
}

async function commitChanges() {
  const message = commitMessage.value.trim();
  if (!message) return;
  if (await runGit(["commit", "-m", message])) commitMessage.value = "";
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
  try {
    for (const args of commands) {
      await invoke<string>("git_workspace_command", { rootPath, args });
    }
    commandOutput.value = t("git.discardSucceeded");
    if (props.workspace) {
      try {
        const loadedWorkspace = await loadWorkspaceProject(rootPath);
        emit("reload-workspace", loadedWorkspace);
      } catch (error) {
        commandOutput.value = `${t("git.reloadFailed")}: ${String(error)}`;
      }
    }
    return true;
  } catch (error) {
    commandOutput.value = String(error);
    return false;
  } finally {
    await refresh();
    isRunningCommand.value = false;
  }
}

async function discardChange(file: ChangedFile) {
  const confirmed = window.confirm(
    t("git.confirmDiscardFile", { path: file.path }),
  );
  if (!confirmed || !currentRoot.value || isRunningCommand.value) return;

  await runDiscardCommands(discardCommands(file));
}

async function discardAllChanges() {
  if (
    !changedFiles.value.length ||
    isRunningCommand.value ||
    !window.confirm(t("git.confirmDiscardAll"))
  ) {
    return;
  }

  const filesToDiscard = [...changedFiles.value];
  await runDiscardCommands(filesToDiscard.flatMap(discardCommands));
}

function tokenizeCommand(input: string): string[] {
  const args: string[] = [];
  let token = "";
  let quote = "";
  let escaped = false;
  for (const character of input.trim()) {
    if (escaped) {
      token += character;
      escaped = false;
    } else if (character === "\\" && quote !== "'") {
      escaped = true;
    } else if (quote) {
      if (character === quote) quote = "";
      else token += character;
    } else if (character === "'" || character === '"') {
      quote = character;
    } else if (/\s/.test(character)) {
      if (token) args.push(token);
      token = "";
    } else {
      token += character;
    }
  }
  if (escaped || quote) throw new Error(t("git.invalidCommandQuotes"));
  if (token) args.push(token);
  if (!args.length) throw new Error(t("git.commandRequired"));
  return args;
}

async function runCustomCommand() {
  try {
    await runGit(tokenizeCommand(commandInput.value));
  } catch (error) {
    commandOutput.value = String(error);
  }
}

watch(
  () => [props.workspace?.id, currentRoot.value],
  () => {
    statusRequestId += 1;
    repositoryStatus.value = null;
    statusError.value = "";
    commandOutput.value = "";
    lastFetchAt.value = "";
    void refresh(true);
  },
  { immediate: true },
);

onMounted(() => {
  autoFetchTimer = window.setInterval(() => {
    void refresh(true);
  }, 120_000);
});

onUnmounted(() => {
  if (autoFetchTimer !== undefined) window.clearInterval(autoFetchTimer);
  statusRequestId += 1;
});
</script>

<template>
  <section class="git-panel">
    <header class="git-panel-header">
      <div>
        <h2>{{ t("sidebar.git") }}</h2>
        <p v-if="workspace">{{ workspace.name }}</p>
      </div>
      <button
        class="git-icon-button"
        type="button"
        :disabled="!currentRoot || isLoading"
        :aria-label="t('git.refresh')"
        :title="t('git.refresh')"
        @click="refresh(true)"
      >
        <PhArrowClockwise :size="17" />
      </button>
    </header>

    <div v-if="!workspace" class="git-empty-state">
      {{ t("git.noWorkspace") }}
    </div>
    <template v-else>
      <div v-if="!props.workspace.projectPathSelected || !currentRoot" class="git-empty-state">
        <p>{{ t("git.folderRequired") }}</p>
        <button class="git-primary-button" type="button" @click="chooseWorkspaceFolder">
          <PhFolderOpen :size="16" />
          {{ t("git.chooseFolder") }}
        </button>
      </div>
      <template v-else-if="currentRoot">
        <div class="git-root-path" :title="currentRoot">{{ currentRoot }}</div>
        <button
          class="git-secondary-button git-change-folder"
          type="button"
          @click="chooseWorkspaceFolder"
        >
          <PhFolderOpen :size="15" />
          {{ t("git.changeFolder") }}
        </button>
        <button class="git-secondary-button" type="button" @click="reloadFromDisk">
          <PhArrowClockwise :size="15" />
          {{ t("git.reloadFromDisk") }}
        </button>
        <p v-if="statusError" class="git-message git-error">{{ statusError }}</p>

        <div v-if="canInitialize" class="git-empty-state">
          <p>{{ t("git.notInitialized") }}</p>
          <button
            class="git-primary-button git-init-button"
            type="button"
            :disabled="isRunningCommand"
            @click="runGit(['init'])"
          >
            <PhGitBranch :size="16" />
            {{ t("git.initialize") }}
          </button>
        </div>

        <template v-if="repositoryStatus?.isRepository">
          <section class="git-section">
            <div class="git-section-title">
              <h3>{{ t("git.changes") }}</h3>
              <div class="git-changes-actions">
                <span>{{ changedFiles.length }}</span>
                <button
                  v-if="changedFiles.length"
                  class="git-icon-button git-discard-all"
                  type="button"
                  :disabled="isRunningCommand"
                  :title="t('git.undoAllChanges')"
                  :aria-label="t('git.undoAllChanges')"
                  @click="discardAllChanges"
                >
                  <PhArrowUUpLeft :size="15" />
                </button>
              </div>
            </div>
            <p v-if="!changedFiles.length" class="git-muted">
              {{ t("git.workingTreeClean") }}
            </p>
            <div v-else class="git-files">
              <div v-for="file in changedFiles" :key="file.path" class="git-changed-file">
                <code>{{ file.code }}</code>
                <button
                  class="git-change-path"
                  type="button"
                  :title="t('git.openDiff')"
                  :disabled="isRunningCommand"
                  @click="openChangeDiff(file.path)"
                >{{ file.path }}</button>
                <button
                  v-if="file.code[1] !== ' ' || file.code === '??'"
                  type="button"
                  :disabled="isRunningCommand"
                  :title="t('git.stageFile')"
                  @click="runGit(['add', '--', file.path])"
                >+</button>
                <button
                  v-if="file.code[0] !== ' ' && file.code[0] !== '?'"
                  type="button"
                  :disabled="isRunningCommand"
                  :title="t('git.unstageFile')"
                  @click="runGit(['restore', '--staged', '--', file.path])"
                >−</button>
                <button
                  type="button"
                  :disabled="isRunningCommand"
                  :title="t('git.undoFileChanges')"
                  :aria-label="t('git.undoFileChanges')"
                  @click="discardChange(file)"
                ><PhArrowUUpLeft :size="13" /></button>
              </div>
            </div>
            <div class="git-button-row">
              <button
                class="git-secondary-button"
                type="button"
                :disabled="isRunningCommand || !changedFiles.some((file) => file.code[1] !== ' ' || file.code === '??')"
                @click="runGit(['add', '--all'])"
              >
                <PhPlus :size="15" />
                {{ t("git.stageAll") }}
              </button>
              <button
                class="git-secondary-button"
                type="button"
                :disabled="isRunningCommand || !changedFiles.some((file) => file.code[0] !== ' ' && file.code[0] !== '?')"
                @click="runGit(['restore', '--staged', '.'])"
              >
                {{ t("git.unstageAll") }}
              </button>
            </div>
            <textarea
              v-model="commitMessage"
              class="git-commit-message"
              rows="2"
              :placeholder="t('git.commitMessage')"
            ></textarea>
            <button
              class="git-primary-button"
              type="button"
              :disabled="isRunningCommand || !commitMessage.trim()"
              @click="commitChanges"
            >
              {{ t("git.commit") }}
            </button>
          </section>

          <section class="git-section">
            <div class="git-section-title git-branch-title">
              <h3><PhGitBranch :size="16" /> {{ t("git.branches") }}</h3>
              <span>{{ repositoryStatus.branch || t("git.detachedHead") }}</span>
            </div>
            <select
              v-model="selectedBranch"
              class="git-branch-select"
              :disabled="isRunningCommand"
              :aria-label="t('git.selectBranch')"
              @change="switchBranch"
            >
              <option
                v-for="branch in branches"
                :key="`${branch.remote ? 'remote' : 'local'}:${branch.name}`"
                :value="`${branch.remote ? 'remote' : 'local'}:${branch.name}`"
              >
                {{ branch.remote ? `↳ ${branch.name}` : branch.name }}
                {{ branch.current ? ` · ${t("git.currentBranch")}` : "" }}
              </option>
            </select>
            <form class="git-branch-create-form" @submit.prevent="createBranch">
              <input
                v-model="newBranchName"
                :placeholder="t('git.newBranchPlaceholder')"
                :aria-label="t('git.newBranchPlaceholder')"
                :disabled="isRunningCommand"
              />
              <button
                class="git-secondary-button"
                type="submit"
                :disabled="isRunningCommand || !newBranchName.trim()"
              >
                <PhPlus :size="15" />
                {{ t("git.createBranch") }}
              </button>
            </form>
            <p v-if="repositoryStatus.upstream" class="git-muted">
              {{ repositoryStatus.upstream }} ·
              {{ trackingCounts.ahead }} {{ t("git.ahead") }},
              {{ trackingCounts.behind }} {{ t("git.behind") }}
            </p>
            <div class="git-button-row">
              <button class="git-secondary-button" type="button" :disabled="isRunningCommand || !repositoryStatus.hasRemote" @click="fetchRemotes()">
                <PhArrowDown :size="15" /> {{ t("git.fetch") }}
              </button>
              <button class="git-secondary-button" type="button" :disabled="isRunningCommand" @click="runGit(['pull'])">
                <PhArrowDown :size="15" /> {{ t("git.pull") }}
              </button>
              <button class="git-secondary-button" type="button" :disabled="isRunningCommand" @click="runGit(['push'])">
                <PhArrowUp :size="15" /> {{ t("git.push") }}
              </button>
            </div>
            <p v-if="lastFetchAt" class="git-muted">
              {{ t("git.lastFetched") }}: {{ lastFetchAt }}
            </p>
          </section>

          <section class="git-section">
            <h3>{{ t("git.commitGraph") }}</h3>
            <p v-if="!commits.length" class="git-muted">{{ t("git.noCommits") }}</p>
            <pre v-else class="git-commit-graph">{{ repositoryStatus.graph }}</pre>
          </section>

          <section class="git-section git-command-section">
            <h3>{{ t("git.advancedCommand") }}</h3>
            <form class="git-command-form" @submit.prevent="runCustomCommand">
              <span aria-hidden="true">git</span>
              <input v-model="commandInput" :placeholder="t('git.commandPlaceholder')" />
              <button type="submit" :disabled="isRunningCommand">{{ t("git.run") }}</button>
            </form>
            <pre v-if="commandOutput" class="git-command-output">{{ commandOutput }}</pre>
          </section>
        </template>
      </template>
    </template>
  </section>
</template>

<style scoped>
.git-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  height: 100%;
  overflow: auto;
  padding: 16px 12px;
  color: var(--text-primary);
}
.git-panel-header,
.git-section-title,
.git-button-row,
.git-command-form,
.git-changes-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.git-panel-header,
.git-section-title {
  justify-content: space-between;
}
.git-changes-actions { gap: 5px; }
.git-discard-all { width: 24px; height: 24px; }
.git-panel-header h2,
.git-section h3 {
  margin: 0;
  font-size: 13px;
  font-weight: 650;
}
.git-panel-header p,
.git-muted,
.git-message {
  margin: 4px 0 0;
  color: var(--text-secondary);
  font-size: 11px;
  overflow-wrap: anywhere;
}
.git-icon-button,
.git-secondary-button,
.git-primary-button,
.git-command-form button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  background: var(--surface-secondary);
  color: var(--text-primary);
  font-size: 11px;
  cursor: pointer;
}
.git-changed-file .git-change-path {
  overflow: hidden;
  width: 100%;
  min-width: 0;
  height: auto;
  padding: 2px 0;
  border: 0;
  background: transparent;
  color: var(--text-primary);
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.git-changed-file .git-change-path:hover:not(:disabled) {
  color: var(--accent-color);
}
.git-icon-button {
  width: 28px;
  height: 28px;
}
.git-secondary-button,
.git-primary-button,
.git-command-form button {
  min-height: 29px;
  padding: 0 9px;
}
.git-primary-button {
  border-color: var(--accent-color);
  background: var(--accent-color);
  color: var(--accent-text, #fff);
}
.git-init-button {
  align-self: flex-start;
}
.git-icon-button:disabled,
.git-secondary-button:disabled,
.git-primary-button:disabled,
.git-command-form button:disabled {
  opacity: 0.5;
  cursor: default;
}
.git-empty-state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  color: var(--text-secondary);
  font-size: 12px;
}
.git-empty-state p {
  margin: 0;
}
.git-root-path {
  overflow: hidden;
  color: var(--text-secondary);
  font: 10px/1.4 monospace;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.git-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 11px;
  border-top: 1px solid var(--border-color);
}
.git-section-title > span {
  color: var(--text-secondary);
  font-size: 11px;
}
.git-section-title h3 {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.git-branch-title > span {
  overflow: hidden;
  max-width: 50%;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.git-branch-select {
  width: 100%;
  min-height: 30px;
  padding: 4px 8px;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  background: var(--surface-secondary);
  color: var(--text-primary);
}
.git-branch-select:disabled {
  opacity: 0.6;
}
.git-branch-create-form {
  display: flex;
  gap: 6px;
}
.git-branch-create-form input {
  flex: 1;
  min-width: 0;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  padding: 6px;
  background: var(--surface-secondary);
  color: var(--text-primary);
  font: inherit;
  font-size: 11px;
}
.git-files,
.git-commits {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 11px;
}
.git-files > div,
.git-commits li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  gap: 7px;
  align-items: center;
  min-width: 0;
}
.git-changed-file {
  min-width: 0;
}
.git-changed-file button {
  min-width: 20px;
  height: 20px;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  background: var(--surface-secondary);
  color: var(--text-primary);
  cursor: pointer;
}
.git-changed-file button:disabled {
  opacity: 0.5;
  cursor: default;
}
.git-files span,
.git-commits span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.git-files code,
.git-commits code {
  color: var(--accent-color);
  font-size: 10px;
}
.git-button-row {
  flex-wrap: wrap;
}
.git-commit-message {
  width: 100%;
  box-sizing: border-box;
  resize: vertical;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  padding: 7px;
  background: var(--surface-secondary);
  color: var(--text-primary);
  font: inherit;
  font-size: 11px;
}
.git-commits li {
  grid-template-columns: auto minmax(0, 1fr);
}
.git-commits small {
  grid-column: 2;
  color: var(--text-secondary);
  font-size: 10px;
}
.git-commit-graph {
  max-height: 220px;
  overflow: auto;
  margin: 0;
  padding: 8px;
  border-radius: 5px;
  background: var(--surface-secondary);
  color: var(--text-primary);
  font: 10px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
  white-space: pre;
}
.git-file-tree {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11px;
}
.git-file-tree-entry {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  min-height: 21px;
  color: var(--text-secondary);
}
.git-file-tree-entry span {
  overflow: hidden;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text-primary);
  font: inherit;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.git-command-form {
  min-width: 0;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  padding-left: 7px;
  color: var(--text-secondary);
  font: 10px monospace;
}
.git-command-form input {
  flex: 1;
  min-width: 0;
  height: 28px;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--text-primary);
  font: inherit;
}
.git-command-form button {
  border: 0;
  border-radius: 0 4px 4px 0;
}
.git-command-output {
  max-height: 180px;
  overflow: auto;
  margin: 0;
  padding: 8px;
  border-radius: 5px;
  background: var(--surface-secondary);
  color: var(--text-primary);
  font: 10px/1.5 monospace;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.git-error {
  color: var(--error-color, #e66);
}
</style>
