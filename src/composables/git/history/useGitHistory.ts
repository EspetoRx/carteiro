import { computed, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import { invoke } from "@tauri-apps/api/core";
import type { GitCommit, ChangedFile, GitHistoryProps, GitHistoryEmit } from "../../../types/git/history";
import { getGitHistoryDiff } from "../../../utils/git/history/gitHistoryDiff";
import { useGitHistoryFiles } from "./useGitHistoryFiles";

export function useGitHistory(props: GitHistoryProps, emit: GitHistoryEmit) {
  let refreshTimer: number | undefined;
  let requestId = 0;
  let filesRequestId = 0;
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
      const { original, modified, parentHash } = await getGitHistoryDiff(historyRoot.value, commit, path);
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

  function toggleDirectory(path: string) {
    const next = new Set(expandedDirectories.value);
    if (next.has(path)) next.delete(path);
    else next.add(path);
    expandedDirectories.value = next;
  }
  const { filteredFiles, commitTotals, directories } = useGitHistoryFiles(changedFiles, fileSearch);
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

  return reactive({
    branches,
    selectedBranch,
    commits,
    selectedAuthor,
    searchTerms,
    selectedCommitHash,
    isLoading,
    changedFiles,
    isFilesLoading,
    fileSearch,
    expandedDirectories,
    errorMessage,
    filteredCommits,
    authors,
    selectedCommit,
    isFileHistory,
    historyRoot,
    historyWorkspaceId,
    historyFilePath,
    parseCommits,
    refreshHistory,
    loadCommitFiles,
    openFileDiff,
    toggleDirectory,
    filteredFiles,
    commitTotals,
    directories,
  });
}

export type GitHistory = ReturnType<typeof useGitHistory>;
