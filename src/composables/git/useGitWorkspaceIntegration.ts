import { onUnmounted, ref } from "vue";
import { useI18n } from "../../i18n";
import { showAppAlert } from "../app/useAppAlerts";
import type { GitWorkspaceIntegrationOptions } from "../../types/git/workspaceIntegration";
import type { Workspace } from "../../types/workspaces/workspace";
import { isDesktopRuntime } from "../../utils/requests/httpTransport";
import {
  loadWorkspaceProject,
  syncWorkspaceProject,
} from "../../utils/workspaces/workspaceProject";
import { useWorkspaceProjectSync } from "../workspaces/useWorkspaceProjectSync";
import { useGitEditorTabs } from "./workspace/useGitEditorTabs";
import { useGitHistoryTabs } from "./workspace/useGitHistoryTabs";
import { useGitWorkspaceClone } from "./workspace/useGitWorkspaceClone";
import { useGitWorkspaceStatus } from "./workspace/useGitWorkspaceStatus";

export function useGitWorkspaceIntegration(options: GitWorkspaceIntegrationOptions) {
  const { t } = useI18n();
  const status = useGitWorkspaceStatus(options);
  const { refreshActiveWorkspaceGitStatus } = status;
  const isGitCloneModalOpen = ref(false);
  const historyTabs = useGitHistoryTabs(options);

  function openGitCloneModal() {
    if (!isDesktopRuntime()) {
      showAppAlert(t("git.webUnavailable"));
      return false;
    }
    isGitCloneModalOpen.value = true;
    return true;
  }
  const { handleGitRepositoryCloned } = useGitWorkspaceClone(options, refreshActiveWorkspaceGitStatus);

  const editorTabs = useGitEditorTabs(options);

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
      showAppAlert(
        t("git.alert.reloadWorkspace", { error: String(error) }),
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
        showAppAlert(
          t("git.alert.connectWorkspace", { error: String(syncError) }),
        );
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

  return {
    ...status,
    ...historyTabs,
    ...editorTabs,
    isGitCloneModalOpen,
    openGitCloneModal,
    handleGitRepositoryCloned,
    reloadWorkspaceAfterGitFileSave,
    updateWorkspaceProjectPath,
    reloadWorkspaceProject,
  };
}
