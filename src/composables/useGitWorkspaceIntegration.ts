import { computed, onUnmounted, ref, watch, type Ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../i18n";
import { useWorkspaceProjectSync } from "./useWorkspaceProjectSync";
import { isDesktopRuntime } from "../utils/httpTransport";
import {
  loadWorkspaceProject,
  syncWorkspaceProject,
} from "../utils/workspaceProject";
import type { Environment, SavedRequest, Workspace } from "../types/sidebar";
import type { Tab } from "../types/tab";

type AddTab = (tab: Pick<Tab, "name"> & Partial<Tab>) => void;

type GitDiffPayload = {
  path: string;
  original: string;
  modified: string;
  workspaceId: string;
  historyCommit?: {
    parentHash: string | null;
    commitHash: string;
    shortCommitHash: string;
    subject: string;
    author: string;
    email: string;
    date: string;
  };
};

type GitFilePayload = {
  workspaceId: string;
  rootPath: string;
  path: string;
  content: string;
};

type MarkdownFilePayload = {
  workspaceId: string;
  rootPath: string;
  fileName: string;
  path?: string;
  contents: string;
};

export function useGitWorkspaceIntegration(options: {
  workspaces: Ref<Workspace[]>;
  activeWorkspaceId: Ref<string>;
  tabs: Ref<Tab[]>;
  activeTabId: Ref<string>;
  environments: Ref<Environment[]>;
  addNewTab: AddTab;
  handleImportWorkspace: (workspace: Workspace) => void;
  handleCreateWorkspace: (name: string) => boolean;
  onOpenSavedRequest: (request: SavedRequest) => void;
  openFlow: (flowId: string) => void;
  openEnvironmentVariables: (environmentId: string) => void;
}) {
  const { t } = useI18n();
  const activeWorkspaceGitStatus = ref<{
    workspaceId: string;
    isRepository: boolean;
    branch: string;
  } | null>(null);
  const hasActiveGitRepository = computed(
    () =>
      activeWorkspaceGitStatus.value?.workspaceId ===
        options.activeWorkspaceId.value &&
      activeWorkspaceGitStatus.value.isRepository,
  );
  const isGitCloneModalOpen = ref(false);
  const gitHistoryRefreshKey = ref(0);
  let activeWorkspaceGitStatusRequestId = 0;

  function openGitCloneModal() {
    if (!isDesktopRuntime()) {
      alert(t("git.webUnavailable"));
      return false;
    }
    isGitCloneModalOpen.value = true;
    return true;
  }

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

  function uniqueWorkspaceName(name: string) {
    const baseName = name.trim() || "Git Workspace";
    let candidate = baseName;
    let suffix = 2;
    const existingNames = new Set(
      options.workspaces.value.map((workspace) =>
        workspace.name.trim().toLowerCase(),
      ),
    );
    while (existingNames.has(candidate.toLowerCase())) {
      candidate = `${baseName} (${suffix})`;
      suffix += 1;
    }
    return candidate;
  }

  async function handleGitRepositoryCloned(payload: {
    path: string;
    name: string;
  }) {
    try {
      const files = await invoke<
        Array<{ path: string; isDirectory: boolean }>
      >("git_workspace_list_files", { rootPath: payload.path });
      const hasManifest = files.some(
        (file) => file.path === "workspace.cwsk" && !file.isDirectory,
      );

      if (hasManifest) {
        try {
          const importedWorkspace = await loadWorkspaceProject(payload.path);
          if (
            options.workspaces.value.some(
              (workspace) => workspace.id === importedWorkspace.id,
            )
          ) {
            const originalWorkspaceId = importedWorkspace.id;
            const clonedWorkspaceId = `ws-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            await invoke("git_workspace_rebind_project", {
              rootPath: payload.path,
              expectedWorkspaceId: originalWorkspaceId,
              newWorkspaceId: clonedWorkspaceId,
            });
            importedWorkspace.id = clonedWorkspaceId;
          }
          options.handleImportWorkspace(importedWorkspace);
          await refreshActiveWorkspaceGitStatus();
          return;
        } catch (error) {
          console.error(
            "Unable to load the cloned Carteiro workspace manifest.",
            error,
          );
          const workspaceName = uniqueWorkspaceName(payload.name);
          if (!options.handleCreateWorkspace(workspaceName)) {
            throw new Error(
              "Unable to create a workspace for the cloned repository.",
            );
          }
          const workspace = options.workspaces.value.find(
            (item) => item.id === options.activeWorkspaceId.value,
          );
          if (!workspace)
            throw new Error("The new workspace could not be found.");
          workspace.projectPath = payload.path;
          workspace.projectPathSelected = true;
          workspace.projectInitialized = true;
          await refreshActiveWorkspaceGitStatus();
          alert(
            `The repository was cloned and remains available in Git, but Carteiro could not safely load or link its workspace.cwsk: ${String(error)}`,
          );
          return;
        }
      }

      const workspaceName = uniqueWorkspaceName(payload.name);
      if (!options.handleCreateWorkspace(workspaceName)) {
        throw new Error(
          "Unable to create a workspace for the cloned repository.",
        );
      }
      const workspace = options.workspaces.value.find(
        (item) => item.id === options.activeWorkspaceId.value,
      );
      if (!workspace) throw new Error("The new workspace could not be found.");
      workspace.projectPath = payload.path;
      workspace.projectPathSelected = true;
      workspace.projectInitialized = false;
      try {
        await syncWorkspaceProject(workspace);
        workspace.projectInitialized = true;
      } catch (error) {
        console.error(
          "The cloned repository is connected, but project files could not be initialized.",
          error,
        );
        alert(
          `The repository was cloned and connected, but Carteiro could not initialize its workspace files: ${String(error)}`,
        );
      }
      await refreshActiveWorkspaceGitStatus();
    } catch (error) {
      console.error(
        "Unable to create a workspace from the cloned Git repository.",
        error,
      );
      alert(
        `The repository was cloned, but Carteiro could not connect it to a workspace: ${String(error)}`,
      );
    }
  }

  function openGitFile(payload: GitFilePayload) {
    const fileName = payload.path.split("/").pop() || payload.path;
    if (fileName.toLocaleLowerCase().endsWith(".md")) {
      openMarkdownFile({
        workspaceId: payload.workspaceId,
        rootPath: payload.rootPath,
        fileName,
        path: payload.path,
        contents: payload.content,
      });
      return;
    }

    const match = fileName.match(/^(.*)\.(creq|cflow|cenv)$/i);
    if (match) {
      const [, fileToken, extension] = match;
      const workspace = options.workspaces.value.find(
        (item) => item.id === payload.workspaceId,
      );
      if (!workspace) {
        console.error(
          `Cannot open ${payload.path}: its workspace is no longer available.`,
        );
        return;
      }
      const pathToken = (value: string) =>
        value.replace(/[^a-zA-Z0-9_-]/g, "_") || "item";
      options.activeWorkspaceId.value = workspace.id;

      if (extension.toLowerCase() === "creq") {
        const request = workspace.requests.find(
          (item) => pathToken(item.id) === fileToken,
        );
        if (!request) {
          console.error(
            `Cannot find the workspace request associated with ${payload.path}.`,
          );
          return;
        }
        options.onOpenSavedRequest(request);
        return;
      }
      if (extension.toLowerCase() === "cflow") {
        const flow = workspace.flows?.find(
          (item) => pathToken(item.id) === fileToken,
        );
        if (!flow) {
          console.error(
            `Cannot find the workspace flow associated with ${payload.path}.`,
          );
          return;
        }
        options.openFlow(flow.id);
        return;
      }
      const projectEnvironment = workspace.environments.find(
        (item) => pathToken(item.id) === fileToken,
      );
      if (!projectEnvironment) {
        console.error(
          `Cannot find the workspace environment associated with ${payload.path}.`,
        );
        return;
      }
      const environment = options.environments.value.find(
        (item) => item.id === projectEnvironment.id,
      );
      if (environment) Object.assign(environment, projectEnvironment);
      else options.environments.value.push(projectEnvironment);
      options.openEnvironmentVariables(projectEnvironment.id);
      return;
    }

    const existingTab = options.tabs.value.find(
      (tab) =>
        tab.gitFileEditor?.workspaceId === payload.workspaceId &&
        tab.gitFileEditor.path === payload.path,
    );
    const readOnly =
      fileName.toLocaleLowerCase() === "workspace.cwsk" ||
      [".carteiro-files.json", "carteiro-files.json"].includes(
        fileName.toLocaleLowerCase(),
      );
    if (existingTab?.gitFileEditor) {
      existingTab.gitFileEditor.rootPath = payload.rootPath;
      existingTab.gitFileEditor.readOnly = readOnly;
      if (existingTab.gitFileEditor.contents === undefined) {
        existingTab.gitFileEditor.contents = payload.content;
      }
      options.activeTabId.value = existingTab.id;
      return;
    }
    options.addNewTab({
      name: payload.path,
      method: "GET",
      protocol: "http",
      workspaceId: payload.workspaceId,
      gitFileEditor: {
        workspaceId: payload.workspaceId,
        rootPath: payload.rootPath,
        path: payload.path,
        contents: payload.content,
        readOnly,
      },
    });
  }

  function renameGitFile(payload: {
    workspaceId: string;
    oldPath: string;
    newPath: string;
  }) {
    for (const tab of options.tabs.value) {
      const file = tab.gitFileEditor;
      if (
        file?.workspaceId !== payload.workspaceId ||
        (file.path !== payload.oldPath &&
          !file.path.startsWith(`${payload.oldPath}/`))
      ) {
        continue;
      }
      file.path = `${payload.newPath}${file.path.slice(payload.oldPath.length)}`;
      tab.name = file.path;
    }
  }

  async function reloadWorkspaceAfterGitFileSave(payload: {
    workspaceId: string;
    path: string;
  }) {
    const workspace = options.workspaces.value.find(
      (item) => item.id === payload.workspaceId,
    );
    if (!workspace?.projectPath) return;
    try {
      const loadedWorkspace = await loadWorkspaceProject(workspace.projectPath);
      loadedWorkspace.id = workspace.id;
      reloadWorkspaceProject(loadedWorkspace);
      workspaceProjectSync.markWorkspaceLoaded(
        workspace.id,
        workspace.projectPath,
      );
      for (const environment of loadedWorkspace.environments) {
        const globalEnvironment = options.environments.value.find(
          (item) => item.id === environment.id,
        );
        if (globalEnvironment) Object.assign(globalEnvironment, environment);
        else options.environments.value.push(environment);
      }
    } catch (error) {
      console.error(
        `Unable to reload workspace after saving ${payload.path}.`,
        error,
      );
      alert(
        `The file was saved, but Carteiro could not reload the workspace data: ${String(error)}`,
      );
    }
    await refreshActiveWorkspaceGitStatus();
  }

  const workspaceProjectSync = useWorkspaceProjectSync(
    options.workspaces,
    reloadWorkspaceProject,
  );
  onUnmounted(workspaceProjectSync.stop);

  async function updateWorkspaceProjectPath(payload: {
    workspaceId: string;
    path: string;
  }) {
    const workspace = options.workspaces.value.find(
      (item) => item.id === payload.workspaceId,
    );
    if (!workspace) return;
    workspaceProjectSync.markWorkspaceLoaded(
      workspace.id,
      workspace.projectPath || "",
    );
    const previousPath = workspace.projectPath;
    const previousPathSelected = workspace.projectPathSelected;
    const previousInitialized = workspace.projectInitialized;

    try {
      const existingProject = await loadWorkspaceProject(payload.path);
      if (existingProject.id !== workspace.id) {
        throw new Error(
          "The selected folder belongs to a different Carteiro workspace.",
        );
      }
      for (const environment of existingProject.environments) {
        const localEnvironment = workspace.environments.find(
          (item) => item.id === environment.id,
        );
        if (!environment.variables.length && localEnvironment) {
          environment.variables = localEnvironment.variables;
        }
      }
      existingProject.projectPath = payload.path;
      existingProject.projectPathSelected = true;
      existingProject.projectInitialized = true;
      reloadWorkspaceProject(existingProject);
    } catch {
      try {
        workspace.projectPath = payload.path;
        workspace.projectPathSelected = true;
        workspace.projectInitialized = false;
        await syncWorkspaceProject(workspace);
        workspace.projectInitialized = true;
      } catch (syncError) {
        workspace.projectPath = previousPath;
        workspace.projectPathSelected = previousPathSelected;
        workspace.projectInitialized = previousInitialized;
        alert(`Unable to connect this workspace folder: ${String(syncError)}`);
        return;
      }
    }
  }

  function reloadWorkspaceProject(loadedWorkspace: Workspace) {
    const workspace = options.workspaces.value.find(
      (item) => item.id === loadedWorkspace.id,
    );
    if (!workspace) return;

    for (const savedRequest of loadedWorkspace.requests) {
      const openedTab = options.tabs.value.find(
        (tab) => tab.savedRequestId === savedRequest.id,
      );
      if (!openedTab) continue;
      Object.assign(openedTab, {
        name: savedRequest.name,
        method: savedRequest.method,
        protocol: savedRequest.protocol || "http",
        protocolConfig: savedRequest.protocolConfig,
        url: savedRequest.url,
        reqBody: savedRequest.reqBody || "",
        queryParams: savedRequest.queryParams || [],
        headerParams: savedRequest.headerParams || [],
        auth: savedRequest.auth || { type: "none" },
        preRequestScript: savedRequest.preRequestScript || "",
        testScript: savedRequest.testScript || "",
        postRequestScript: savedRequest.postRequestScript || "",
      });
    }

    Object.assign(workspace, loadedWorkspace);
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

  function openMarkdownFile(payload: MarkdownFilePayload) {
    const markdownEditor = { ...payload, path: payload.path || payload.fileName };
    const existingTab = options.tabs.value.find(
      (tab) =>
        tab.markdownEditor?.workspaceId === payload.workspaceId &&
        tab.markdownEditor.path === markdownEditor.path,
    );
    if (existingTab?.markdownEditor) {
      existingTab.markdownEditor.rootPath = payload.rootPath;
      options.activeTabId.value = existingTab.id;
      return;
    }
    options.addNewTab({
      name: payload.fileName,
      method: "GET",
      protocol: "http",
      workspaceId: payload.workspaceId,
      markdownEditor,
    });
  }

  function updateActiveWorkspaceGitStatus(
    payload: {
      workspaceId: string;
      isRepository: boolean;
      branch: string;
    } | null,
  ) {
    if (payload && payload.workspaceId === options.activeWorkspaceId.value) {
      activeWorkspaceGitStatus.value = payload;
    }
  }

  async function refreshActiveWorkspaceGitStatus() {
    if (!isDesktopRuntime()) {
      activeWorkspaceGitStatus.value = null;
      return;
    }
    const requestId = ++activeWorkspaceGitStatusRequestId;
    const workspace = options.workspaces.value.find(
      (item) => item.id === options.activeWorkspaceId.value,
    );
    const rootPath =
      workspace?.projectPathSelected && workspace.projectPath
        ? workspace.projectPath
        : "";
    if (!workspace || !rootPath) {
      activeWorkspaceGitStatus.value = null;
      return;
    }
    try {
      const status = await invoke<{
        isRepository: boolean;
        branch: string;
      }>("git_workspace_status", { rootPath });
      if (
        requestId === activeWorkspaceGitStatusRequestId &&
        workspace.id === options.activeWorkspaceId.value &&
        rootPath === workspace.projectPath
      ) {
        activeWorkspaceGitStatus.value = {
          workspaceId: workspace.id,
          isRepository: status.isRepository,
          branch: status.branch,
        };
      }
    } catch (error) {
      if (requestId === activeWorkspaceGitStatusRequestId) {
        activeWorkspaceGitStatus.value = null;
        console.error("Unable to refresh active workspace Git status.", error);
      }
    }
  }

  watch(
    () => {
      const workspace = options.workspaces.value.find(
        (item) => item.id === options.activeWorkspaceId.value,
      );
      return [
        options.activeWorkspaceId.value,
        workspace?.projectPath || "",
        Boolean(workspace?.projectPathSelected),
      ];
    },
    () => void refreshActiveWorkspaceGitStatus(),
    { immediate: true },
  );

  return {
    gitHistoryRefreshKey,
    hasActiveGitRepository,
    isGitCloneModalOpen,
    activeWorkspaceGitStatus,
    openGitCloneModal,
    openGitHistory,
    openGitFileHistory,
    handleGitRepositoryCloned,
    openGitFile,
    renameGitFile,
    reloadWorkspaceAfterGitFileSave,
    updateWorkspaceProjectPath,
    reloadWorkspaceProject,
    openGitDiff,
    openMarkdownFile,
    updateActiveWorkspaceGitStatus,
    refreshActiveWorkspaceGitStatus,
  };
}
