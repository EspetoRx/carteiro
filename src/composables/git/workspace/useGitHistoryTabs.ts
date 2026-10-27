import { ref } from "vue";
import { useI18n } from "../../../i18n";
import type { GitDiffPayload, GitWorkspaceIntegrationOptions } from "../../../types/git/workspaceIntegration";

export function useGitHistoryTabs(options: GitWorkspaceIntegrationOptions) {
  const { t } = useI18n();
  const gitHistoryRefreshKey = ref(0);

  function openGitHistory(payload: { workspaceId: string; rootPath: string }) {
    const existingTab = options.tabs.value.find(
      (tab) => tab.gitHistory?.workspaceId === payload.workspaceId,
    );
    if (existingTab?.gitHistory) {
      existingTab.gitHistory.rootPath = payload.rootPath;
      gitHistoryRefreshKey.value += 1;
      options.activeTabId.value = existingTab.id;
      return;
    }
    options.addNewTab({
      name: t("git.historyTitle"),
      method: "GET",
      protocol: "http",
      workspaceId: payload.workspaceId,
      gitHistory: payload,
    });
  }

  function openGitFileHistory(payload: {
    workspaceId: string;
    rootPath: string;
    path: string;
  }) {
    const existingTab = options.tabs.value.find(
      (tab) =>
        tab.gitFileHistory?.workspaceId === payload.workspaceId &&
        tab.gitFileHistory.path === payload.path,
    );
    if (existingTab?.gitFileHistory) {
      existingTab.gitFileHistory.rootPath = payload.rootPath;
      gitHistoryRefreshKey.value += 1;
      options.activeTabId.value = existingTab.id;
      return;
    }
    options.addNewTab({
      name: `${t("git.fileHistory")}: ${payload.path.split("/").pop()}`,
      method: "GET",
      protocol: "http",
      workspaceId: payload.workspaceId,
      gitFileHistory: payload,
    });
  }

  function openGitDiff(payload: GitDiffPayload) {
    const workspaceId = payload.workspaceId;
    const existingTab = options.tabs.value.find(
      (tab) =>
        tab.gitDiff?.path === payload.path &&
        tab.gitDiff?.historyCommit?.commitHash ===
        payload.historyCommit?.commitHash &&
        (!tab.gitDiff.workspaceId || tab.gitDiff.workspaceId === workspaceId),
    );
    if (existingTab?.gitDiff) {
      Object.assign(existingTab.gitDiff, payload, {
        workspaceId,
        sideBySide: existingTab.gitDiff.sideBySide ?? true,
      });
      options.activeTabId.value = existingTab.id;
      return;
    }
    options.addNewTab({
      name: `GIT Diff: ${payload.path}${payload.historyCommit ? ` (${payload.historyCommit.shortCommitHash})` : ""}`,
      method: "GET",
      protocol: "http",
      workspaceId,
      gitDiff: { ...payload, workspaceId, sideBySide: true },
    });
  }

  return { gitHistoryRefreshKey, openGitHistory, openGitFileHistory, openGitDiff };
}
