<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../i18n";
import type { Tab } from "../../types/tab";
import {
  PhArrowClockwise,
  PhGitCommit,
  PhMagnifyingGlass,
  PhFile,
  PhFolder,
  PhArrowSquareOut,
  PhClockCounterClockwise,
} from "@phosphor-icons/vue";

type GitCommit = {
  hash: string;
  shortHash: string;
  author: string;
  email: string;
  date: string;
  subject: string;
  body: string;
};
type ChangedFile = { path: string; additions: number; deletions: number };
type DirectoryChanges = {
  path: string;
  files: ChangedFile[];
  additions: number;
  deletions: number;
};

const props = defineProps<{
  tab: Tab;
  refreshKey: number;
}>();
const emit = defineEmits<{
  (event: "open-diff", payload: {
    workspaceId: string;
    path: string;
    original: string;
    modified: string;
    historyCommit?: {
      parentHash: string | null;
      commitHash: string;
      shortCommitHash: string;
      subject: string;
      author: string;
      email: string;
      date: string;
    };
  }): void;
  (event: "open-file-history", payload: {
    workspaceId: string;
    rootPath: string;
    path: string;
  }): void;
}>();
const { t } = useI18n();
const branches = ref<string[]>([]);
const selectedBranch = ref("");
const commits = ref<GitCommit[]>([]);
const selectedAuthor = ref("");
const searchTerms = ref("");
const selectedCommitHash = ref("");
const isLoading = ref(false);
const changedFiles = ref<ChangedFile[]>([]);
const isFilesLoading = ref(false);
const fileSearch = ref("");
const expandedDirectories = ref(new Set<string>());
const errorMessage = ref("");
let refreshTimer: number | undefined;
let requestId = 0;
let filesRequestId = 0;

const filteredCommits = computed(() => {
  const terms = searchTerms.value.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return commits.value.filter((commit) => {
    if (selectedAuthor.value && commit.author !== selectedAuthor.value) return false;
    const searchable = [
      commit.hash,
      commit.shortHash,
      commit.author,
      commit.email,
      commit.subject,
      commit.body,
    ].join(" ").toLocaleLowerCase();
    return terms.every((term) => searchable.includes(term));
  });
});

const authors = computed(() =>
  [...new Set(commits.value.map((commit) => commit.author))]
    .filter(Boolean)
    .sort((left, right) => left.localeCompare(right)),
);
const selectedCommit = computed(
  () => commits.value.find((commit) => commit.hash === selectedCommitHash.value) ?? null,
);
const isFileHistory = computed(() => Boolean(props.tab.gitFileHistory));
const historyRoot = computed(
  () => props.tab.gitFileHistory?.rootPath || props.tab.gitHistory?.rootPath || "",
);
const historyWorkspaceId = computed(
  () => props.tab.gitFileHistory?.workspaceId || props.tab.gitHistory?.workspaceId || "",
);
const historyFilePath = computed(() => props.tab.gitFileHistory?.path || "");
const filteredFiles = computed(() => {
  const query = fileSearch.value.trim().toLocaleLowerCase();
  return changedFiles.value.filter((file) => !query || file.path.toLocaleLowerCase().includes(query));
});
const commitTotals = computed(() => changedFiles.value.reduce(
  (totals, file) => ({
    additions: totals.additions + file.additions,
    deletions: totals.deletions + file.deletions,
  }),
  { additions: 0, deletions: 0 },
));
const directories = computed<DirectoryChanges[]>(() => {
  const grouped = new Map<string, DirectoryChanges>();
  for (const file of filteredFiles.value) {
    const separator = file.path.lastIndexOf("/");
    const directory = separator < 0 ? "." : file.path.slice(0, separator);
    const group = grouped.get(directory) || {
      path: directory,
      files: [],
      additions: 0,
      deletions: 0,
    };
    group.files.push(file);
    group.additions += file.additions;
    group.deletions += file.deletions;
    grouped.set(directory, group);
  }
  return [...grouped.values()].sort((left, right) => left.path.localeCompare(right.path));
});

function changePercent(additions: number, deletions: number) {
  const total = additions + deletions;
  return total ? { additions: `${(additions / total) * 100}%`, deletions: `${(deletions / total) * 100}%` } : { additions: "0%", deletions: "0%" };
}

function parseCommits(output: string): GitCommit[] {
  return output.split("\x1e").filter((record) => record.trim()).map((record) => {
    const fields = record.replace(/^\r?\n/, "").split("\x1f");
    const [hash = "", shortHash = "", author = "", email = "", date = "", subject = "", ...body] = fields;
    return { hash, shortHash, author, email, date, subject, body: body.join("\x1f").trim() };
  }).filter((commit) => commit.hash);
}

async function refreshHistory(resetBranch = false) {
  if (!historyRoot.value || isLoading.value) return;
  const currentRequest = ++requestId;
  isLoading.value = true;
  errorMessage.value = "";
  try {
    if (isFileHistory.value) {
      const output = await invoke<string>("git_workspace_command", {
        rootPath: historyRoot.value,
        args: [
          "log",
          "--all",
          "--follow",
          "--date=iso-strict",
          "--format=%H%x1f%h%x1f%an%x1f%ae%x1f%aI%x1f%s%x1f%b%x1e",
          "--",
          historyFilePath.value,
        ],
      });
      if (currentRequest !== requestId) return;
      commits.value = parseCommits(output);
    } else {
      const branchOutput = await invoke<string>("git_workspace_command", {
        rootPath: historyRoot.value,
        args: [
          "for-each-ref",
          "--format=%(refname:short)%09%(HEAD)",
          "refs/heads",
          "refs/remotes",
        ],
      });
      if (currentRequest !== requestId) return;
      const availableBranches = branchOutput
        .split("\n")
        .map((line) => line.split("\t"))
        .filter(([name]) => Boolean(name) && !name.endsWith("/HEAD"))
        .map(([name]) => name);
      const currentBranch = branchOutput
        .split("\n")
        .map((line) => line.split("\t"))
        .find(([, head]) => head === "*")?.[0] || "";
      branches.value = [...new Set(availableBranches)];
      if (
        resetBranch ||
        !selectedBranch.value ||
        !branches.value.includes(selectedBranch.value)
      ) {
        selectedBranch.value = currentBranch || branches.value[0] || "";
      }
      if (!selectedBranch.value) {
        commits.value = [];
        return;
      }
      const output = await invoke<string>("git_workspace_command", {
        rootPath: historyRoot.value,
        args: [
          "log",
          "--date=iso-strict",
          "--format=%H%x1f%h%x1f%an%x1f%ae%x1f%aI%x1f%s%x1f%b%x1e",
          selectedBranch.value,
        ],
      });
      if (currentRequest !== requestId) return;
      commits.value = parseCommits(output);
    }
    if (!commits.value.some((commit) => commit.hash === selectedCommitHash.value)) {
      selectedCommitHash.value = "";
    }
  } catch (error) {
    if (currentRequest === requestId) errorMessage.value = String(error);
  } finally {
    if (currentRequest === requestId) isLoading.value = false;
  }
}

async function loadCommitFiles(commit: GitCommit) {
  if (isFileHistory.value) return;
  const currentRequest = ++filesRequestId;
  isFilesLoading.value = true;
  fileSearch.value = "";
  try {
    const output = await invoke<string>("git_workspace_command", {
      rootPath: historyRoot.value,
      args: ["show", "--format=", "--numstat", "--find-renames", commit.hash],
    });
    if (currentRequest !== filesRequestId) return;
    changedFiles.value = output.split("\n").filter(Boolean).map((line) => {
      const [added = "0", removed = "0", path = ""] = line.split("\t");
      return {
        path,
        additions: Number(added) || 0,
        deletions: Number(removed) || 0,
      };
    }).filter((file) => file.path);
    expandedDirectories.value = new Set(directories.value.map((directory) => directory.path));
  } catch (error) {
    if (currentRequest === filesRequestId) {
      errorMessage.value = String(error);
      changedFiles.value = [];
    }
  } finally {
    if (currentRequest === filesRequestId) isFilesLoading.value = false;
  }
}

async function openFileDiff(commit: GitCommit, path: string) {
  try {
    const { original, modified, parentHash } = await getFileDiff(commit, path);
    emit("open-diff", {
      workspaceId: historyWorkspaceId.value,
      path,
      original,
      modified,
      historyCommit: {
        parentHash,
        commitHash: commit.hash,
        shortCommitHash: commit.shortHash,
        subject: commit.subject,
        author: commit.author,
        email: commit.email,
        date: commit.date,
      },
    });
  } catch (error) {
    errorMessage.value = String(error);
  }
}

async function getFileDiff(commit: GitCommit, path: string) {
  const parentOutput = await invoke<string>("git_workspace_command", {
    rootPath: historyRoot.value,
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
    rootPath: historyRoot.value,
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
          rootPath: historyRoot.value,
          args: ["show", `${parentHash}:${oldPath}`],
        }),
    isDeleted
      ? Promise.resolve("")
      : invoke<string>("git_workspace_command", {
          rootPath: historyRoot.value,
          args: ["show", `${commit.hash}:${newPath}`],
        }),
  ]);
  return { original, modified, parentHash: parentHash || null };
}

function toggleDirectory(path: string) {
  const next = new Set(expandedDirectories.value);
  if (next.has(path)) next.delete(path);
  else next.add(path);
  expandedDirectories.value = next;
}

watch(selectedBranch, () => {
  selectedCommitHash.value = "";
  void refreshHistory();
});
watch(() => props.refreshKey, () => void refreshHistory());
watch(() => [props.tab.gitHistory?.rootPath, props.tab.gitFileHistory?.rootPath, props.tab.gitFileHistory?.path], () => void refreshHistory(true));
watch(selectedCommitHash, (hash) => {
  const commit = commits.value.find((item) => item.hash === hash);
  if (commit) {
    if (isFileHistory.value) void openFileDiff(commit, historyFilePath.value);
    else void loadCommitFiles(commit);
  }
  else {
    filesRequestId += 1;
    changedFiles.value = [];
    errorMessage.value = "";
  }
});

onMounted(() => {
  void refreshHistory(true);
  refreshTimer = window.setInterval(() => void refreshHistory(), 5000);
});
onUnmounted(() => {
  requestId += 1;
  filesRequestId += 1;
  if (refreshTimer !== undefined) window.clearInterval(refreshTimer);
});
</script>

<template>
  <section class="git-history-view">
    <header class="git-history-toolbar">
      <label class="git-history-search">
        <PhMagnifyingGlass :size="15" aria-hidden="true" />
        <input
          v-model="searchTerms"
          type="search"
          :placeholder="t(isFileHistory ? 'git.fileHistorySearch' : 'git.historySearch')"
          :aria-label="t(isFileHistory ? 'git.fileHistorySearch' : 'git.historySearch')"
        />
      </label>
      <label v-if="!isFileHistory" class="git-history-filter">
        <span>{{ t("git.historyBranch") }}</span>
        <select v-model="selectedBranch">
          <option v-for="branch in branches" :key="branch" :value="branch">{{ branch }}</option>
        </select>
      </label>
      <label v-if="!isFileHistory" class="git-history-filter">
        <span>{{ t("git.historyAuthor") }}</span>
        <select v-model="selectedAuthor">
          <option value="">{{ t("git.historyAllAuthors") }}</option>
          <option v-for="author in authors" :key="author" :value="author">{{ author }}</option>
        </select>
      </label>
      <button
        type="button"
        class="git-history-refresh"
        :disabled="isLoading"
        :title="t('git.refresh')"
        :aria-label="t('git.refresh')"
        @click="refreshHistory()"
      >
        <PhArrowClockwise :size="16" :class="{ 'is-spinning': isLoading }" />
      </button>
    </header>

    <div v-if="isFileHistory" class="git-history-file-heading">
      <PhFile :size="16" aria-hidden="true" />
      <strong>{{ historyFilePath }}</strong>
    </div>
    <p v-if="errorMessage" class="git-history-error" role="alert">{{ errorMessage }}</p>
    <div class="git-history-content">
      <div class="git-history-list" role="list" :aria-label="t(isFileHistory ? 'git.fileHistoryTitle' : 'git.historyTitle')">
        <p v-if="!filteredCommits.length && !isLoading" class="git-history-empty">
          {{ commits.length ? t("git.historyNoMatches") : t("git.noCommits") }}
        </p>
        <button
          v-for="commit in filteredCommits"
          :key="commit.hash"
          type="button"
          class="git-history-commit"
          :class="{ 'is-selected': selectedCommitHash === commit.hash }"
          role="listitem"
          @click="selectedCommitHash = commit.hash"
        >
          <PhGitCommit :size="15" class="git-history-commit-icon" aria-hidden="true" />
          <span class="git-history-commit-copy">
            <strong>{{ commit.subject || t("git.historyNoMessage") }}</strong>
            <span>{{ commit.author }} · {{ new Date(commit.date).toLocaleString() }}</span>
            <small>{{ commit.shortHash }}</small>
          </span>
        </button>
      </div>
      <aside v-if="selectedCommit && !isFileHistory" class="git-history-details">
        <header class="git-history-details-heading">
          <div>
            <h2>{{ selectedCommit.subject || t("git.historyNoMessage") }}</h2>
            <p><strong>{{ t("git.historyAuthor") }}:</strong> {{ selectedCommit.author }} &lt;{{ selectedCommit.email }}&gt;</p>
            <p><strong>{{ t("git.historyDate") }}:</strong> {{ new Date(selectedCommit.date).toLocaleString() }}</p>
            <code>{{ selectedCommit.hash }}</code>
          </div>
        </header>
        <pre v-if="selectedCommit.body">{{ selectedCommit.body }}</pre>
        <section v-if="!isFileHistory" class="git-history-files">
          <div class="git-history-files-heading">
            <h3>{{ t("git.historyChangedFiles") }}</h3>
            <span class="git-history-total-stats">
              {{ changedFiles.length }} · <span>+{{ commitTotals.additions }}</span> /
              <span>−{{ commitTotals.deletions }}</span>
            </span>
            <label class="git-history-file-search">
              <PhMagnifyingGlass :size="14" aria-hidden="true" />
              <input
                v-model="fileSearch"
                type="search"
                :placeholder="t('git.historySearchFiles')"
                :aria-label="t('git.historySearchFiles')"
              />
            </label>
          </div>
          <p v-if="isFilesLoading" class="git-history-empty">{{ t("git.historyLoadingFiles") }}</p>
          <p v-else-if="!filteredFiles.length" class="git-history-empty">
            {{ changedFiles.length ? t("git.historyNoFilesMatch") : t("git.historyNoChangedFiles") }}
          </p>
          <div v-else class="git-history-directory-list">
            <section v-for="directory in directories" :key="directory.path" class="git-history-directory">
              <button
                type="button"
                class="git-history-directory-heading"
                :aria-expanded="expandedDirectories.has(directory.path)"
                @click="toggleDirectory(directory.path)"
              >
                <PhFolder :size="15" aria-hidden="true" />
                <strong>{{ directory.path }}</strong>
                <span>{{ directory.files.length }} {{ t("git.historyFilesUnit") }}</span>
                <div class="git-history-change-meter" :aria-label="`${directory.additions} additions, ${directory.deletions} deletions`">
                  <span class="git-history-addition-meter" :style="{ width: changePercent(directory.additions, directory.deletions).additions }"></span>
                  <span class="git-history-deletion-meter" :style="{ width: changePercent(directory.additions, directory.deletions).deletions }"></span>
                </div>
                <small><span>+{{ directory.additions }}</span> / <span>−{{ directory.deletions }}</span></small>
              </button>
              <div v-if="expandedDirectories.has(directory.path)" class="git-history-file-list">
                <article v-for="file in directory.files" :key="file.path" class="git-history-file">
                  <PhFile :size="14" aria-hidden="true" />
                  <span class="git-history-file-path" :title="file.path">{{ file.path.slice(directory.path === "." ? 0 : directory.path.length + 1) }}</span>
                  <div class="git-history-change-meter" :aria-label="`${file.additions} additions, ${file.deletions} deletions`">
                    <span class="git-history-addition-meter" :style="{ width: changePercent(file.additions, file.deletions).additions }"></span>
                    <span class="git-history-deletion-meter" :style="{ width: changePercent(file.additions, file.deletions).deletions }"></span>
                  </div>
                  <small><span>+{{ file.additions }}</span> / <span>−{{ file.deletions }}</span></small>
                  <button
                    type="button"
                    class="git-history-file-action"
                    :title="t('git.historyViewFileDiff')"
                    :aria-label="t('git.historyViewFileDiff')"
                    @click="openFileDiff(selectedCommit, file.path)"
                  ><PhArrowSquareOut :size="15" /></button>
                  <button
                    type="button"
                    class="git-history-file-action"
                    :title="t('git.fileHistory')"
                    :aria-label="t('git.fileHistory')"
                    @click="emit('open-file-history', { workspaceId: historyWorkspaceId, rootPath: historyRoot, path: file.path })"
                  ><PhClockCounterClockwise :size="15" /></button>
                </article>
              </div>
            </section>
          </div>
        </section>
      </aside>
    </div>
  </section>
</template>

<style scoped>
.git-history-view {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  color: var(--text-primary);
}
.git-history-toolbar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 10px;
  min-height: 42px;
  padding: 5px 12px;
  border-bottom: 1px solid var(--border-color);
  background: var(--bg-card);
}
.git-history-search {
  display: flex;
  flex: 1 1 240px;
  align-items: center;
  gap: 7px;
  min-width: 120px;
  padding: 0 8px;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  color: var(--text-secondary);
}
.git-history-search input,
.git-history-filter select {
  min-width: 0;
  height: 29px;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--text-primary);
  font: inherit;
  font-size: 12px;
}
.git-history-search input { flex: 1; }
.git-history-filter {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--text-secondary);
  font-size: 11px;
}
.git-history-filter select {
  max-width: 180px;
  padding: 0 6px;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  background: var(--bg-input);
}
.git-history-refresh {
  display: grid;
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  place-items: center;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
}
.git-history-refresh:hover:not(:disabled) { background: var(--surface-secondary); color: var(--text-primary); }
.is-spinning { animation: git-history-spin 1s linear infinite; }
.git-history-error { margin: 8px 12px; color: var(--error-color, #e66); font-size: 12px; }
.git-history-content { display: flex; flex: 1; min-height: 0; }
.git-history-list { flex: 1; min-width: 0; overflow: auto; }
.git-history-commit {
  display: flex;
  width: 100%;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 14px;
  border: 0;
  border-bottom: 1px solid color-mix(in srgb, var(--border-color) 65%, transparent);
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.git-history-commit:hover { background: var(--surface-secondary); }
.git-history-commit.is-selected { background: color-mix(in srgb, var(--accent-color) 16%, transparent); }
.git-history-commit-icon { flex: 0 0 auto; margin-top: 2px; color: var(--accent-color); }
.git-history-commit-copy { display: grid; flex: 1; gap: 4px; min-width: 0; }
.git-history-commit-copy strong { overflow: hidden; font-size: 12px; font-weight: 550; text-overflow: ellipsis; white-space: nowrap; }
.git-history-commit-copy span,
.git-history-commit-copy small { color: var(--text-secondary); font-size: 11px; }
.git-history-commit-copy small { font-family: ui-monospace, monospace; }
.git-history-empty { padding: 20px; color: var(--text-secondary); text-align: center; font-size: 12px; }
.git-history-details { display: flex; width: min(44%, 560px); flex: 0 0 auto; flex-direction: column; overflow: auto; padding: 16px; border-left: 1px solid var(--border-color); }
.git-history-details-heading { display: flex; flex: 0 0 auto; align-items: flex-start; justify-content: space-between; gap: 12px; }
.git-history-details-heading > div { min-width: 0; }
.git-history-details-heading h2 { margin: 0 0 12px; font-size: 14px; }
.git-history-details h2 { margin: 0 0 12px; font-size: 14px; }
.git-history-details p { overflow-wrap: anywhere; color: var(--text-secondary); font-size: 12px; }
.git-history-details code { display: block; overflow-wrap: anywhere; color: var(--accent-color); font-size: 11px; }
.git-history-details pre { white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; font-size: 12px; }
.git-history-file-heading { display: flex; align-items: center; gap: 8px; min-height: 34px; padding: 0 14px; border-bottom: 1px solid var(--border-color); color: var(--text-secondary); font-size: 12px; }
.git-history-file-heading strong { overflow: hidden; color: var(--text-primary); text-overflow: ellipsis; white-space: nowrap; }
.git-history-files { display: flex; flex-direction: column; gap: 8px; min-height: 0; margin-top: 18px; }
.git-history-files-heading { display: flex; align-items: center; gap: 8px; }
.git-history-files-heading h3 { margin: 0; font-size: 12px; }
.git-history-total-stats { color: var(--text-secondary); font-size: 10px; white-space: nowrap; }
.git-history-total-stats span:first-child { color: var(--success-color, #89d185); }
.git-history-total-stats span:last-child { color: var(--error-color, #f48771); }
.git-history-file-search { display: flex; flex: 1; align-items: center; gap: 6px; min-width: 0; padding: 0 7px; border: 1px solid var(--border-color); border-radius: 4px; color: var(--text-secondary); }
.git-history-file-search input { width: 100%; min-width: 0; height: 27px; border: 0; outline: 0; background: transparent; color: var(--text-primary); font: inherit; font-size: 11px; }
.git-history-directory-list { display: flex; flex-direction: column; gap: 5px; min-height: 0; overflow: auto; }
.git-history-directory { border: 1px solid var(--border-color); border-radius: 5px; }
.git-history-directory-heading,
.git-history-file { display: flex; width: 100%; align-items: center; gap: 8px; min-width: 0; padding: 7px 8px; border: 0; background: transparent; color: var(--text-primary); text-align: left; font: inherit; font-size: 11px; }
.git-history-directory-heading { cursor: pointer; }
.git-history-directory-heading:hover { background: var(--surface-secondary); }
.git-history-directory-heading strong { overflow: hidden; min-width: 0; text-overflow: ellipsis; white-space: nowrap; }
.git-history-directory-heading > span { flex: 0 0 auto; color: var(--text-secondary); }
.git-history-directory-heading small,
.git-history-file small { flex: 0 0 auto; color: var(--text-secondary); white-space: nowrap; font-size: 10px; }
.git-history-directory-heading small span:first-child,
.git-history-file small span:first-child { color: var(--success-color, #89d185); }
.git-history-directory-heading small span:last-child,
.git-history-file small span:last-child { color: var(--error-color, #f48771); }
.git-history-change-meter { display: flex; width: 58px; height: 6px; flex: 0 0 58px; overflow: hidden; border-radius: 4px; background: var(--surface-secondary); }
.git-history-addition-meter { background: var(--success-color, #89d185); }
.git-history-deletion-meter { background: var(--error-color, #f48771); }
.git-history-file-list { padding: 0 5px 5px 20px; }
.git-history-file { min-height: 30px; border-top: 1px solid color-mix(in srgb, var(--border-color) 55%, transparent); color: var(--text-secondary); }
.git-history-file-path { overflow: hidden; flex: 1; min-width: 0; color: var(--text-primary); text-overflow: ellipsis; white-space: nowrap; }
.git-history-file-action,
.git-history-open-file-diff { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; padding: 4px; border: 0; border-radius: 4px; background: transparent; color: var(--text-secondary); cursor: pointer; }
.git-history-file-action:hover,
.git-history-open-file-diff:hover { background: var(--surface-secondary); color: var(--accent-color); }
.git-history-open-file-diff { align-self: flex-start; gap: 6px; padding: 7px 10px; background: var(--surface-secondary); font-size: 12px; }
@keyframes git-history-spin { to { transform: rotate(360deg); } }
@media (max-width: 720px) {
  .git-history-toolbar { flex-wrap: wrap; }
  .git-history-search { flex-basis: 100%; }
  .git-history-filter { flex: 1; }
  .git-history-content { flex-direction: column; }
  .git-history-list { flex: 0 0 38%; }
  .git-history-details { width: auto; flex: 1 1 auto; border-top: 1px solid var(--border-color); border-left: 0; }
}
</style>
