import { watch } from "vue";
import { useI18n } from "../../i18n";
import { showAppAlert } from "../app/useAppAlerts";
import { syncWorkspaceProject } from "../../utils/workspaces/workspaceProject";
import { useAppState } from "../app/useAppState";
import { useEnvironments } from "../environments/useEnvironments";
import { useEnvironmentActions } from "../environments/useEnvironmentActions";
import { useWorkspaceActions } from "./useWorkspaceActions";

type AppState = ReturnType<typeof useAppState>;
type EnvironmentState = ReturnType<typeof useEnvironments>;
type EnvironmentActions = ReturnType<typeof useEnvironmentActions>;
type WorkspaceActions = ReturnType<typeof useWorkspaceActions>;

export function useWorkspaceNavigation(options: {
  app: Pick<
    AppState,
    | "tabs"
    | "activeTabId"
    | "workspaces"
    | "activeWorkspaceId"
    | "activeEnvId"
    | "addNewTab"
    | "closeTab"
    | "handleCreateWorkspace"
    | "handleDeleteWorkspace"
  >;
  environments: Pick<
    EnvironmentState,
    "environments" | "activeEnvId" | "deleteEnvironment"
  >;
  environmentActions: Pick<EnvironmentActions, "cycleEnvironment">;
  workspaceActions: Pick<
    WorkspaceActions,
    | "isCreateWorkspaceModalOpen"
    | "workspaceToDelete"
    | "promptDeleteWorkspace"
    | "cancelDeleteWorkspace"
  >;
}) {
  const { t } = useI18n();

  function executeDeleteWorkspace() {
    if (options.workspaceActions.workspaceToDelete.value) {
      options.app.handleDeleteWorkspace(
        options.workspaceActions.workspaceToDelete.value.id,
      );
      options.workspaceActions.cancelDeleteWorkspace();
    }
  }

  function executeCreateWorkspace(name: string) {
    if (!options.app.handleCreateWorkspace(name)) return;
    options.workspaceActions.isCreateWorkspaceModalOpen.value = false;
  }

  function openSettingsTab() {
    options.app.addNewTab({
      name: t("settings.title"),
      isSettings: true,
    });
  }

  function openDocumentationTab(pageId?: string) {
    const existingTab = options.app.tabs.value.find(
      (tab) => tab.documentation,
    );
    if (existingTab && !pageId) {
      options.app.activeTabId.value = existingTab.id;
      return;
    }
    options.app.addNewTab({
      name: t("docs.title"),
      documentation: { pageId: pageId || "overview" },
    });
  }

  function openEnvironmentVariables(environmentId: string) {
    const environment = options.environments.environments.value.find(
      (item) => item.id === environmentId,
    );
    if (!environment) return;

    options.app.addNewTab({
      name: environment.name,
      environmentId: environment.id,
    });
  }

  function closeEnvironmentVariableTabs() {
    options.app.tabs.value
      .filter((tab) => Boolean(tab.environmentId))
      .forEach((tab) => options.app.closeTab(tab.id));
  }

  function selectEnvironment(environmentId: string) {
    options.environments.activeEnvId.value = environmentId;
    options.app.activeEnvId.value = environmentId;
  }

  async function deleteEnvironmentAndSyncWorkspaces(environmentId: string) {
    const linkedWorkspaces = options.app.workspaces.value.filter((workspace) =>
      workspace.environments.some(
        (environment) => environment.id === environmentId,
      ),
    );
    for (const workspace of linkedWorkspaces) {
      workspace.environments = workspace.environments.filter(
        (environment) => environment.id !== environmentId,
      );
      if (workspace.activeEnvId === environmentId) {
        workspace.activeEnvId = null;
      }
    }

    options.app.tabs.value
      .filter((tab) => tab.environmentId === environmentId)
      .forEach((tab) => options.app.closeTab(tab.id));
    options.environments.deleteEnvironment(environmentId);

    const failedWorkspaces: string[] = [];
    for (const workspace of linkedWorkspaces) {
      if (!workspace.projectPath || !workspace.projectInitialized) continue;
      try {
        await syncWorkspaceProject(workspace);
      } catch (error) {
        failedWorkspaces.push(workspace.name);
        console.error(
          `Environment "${environmentId}" was removed from memory, but workspace "${workspace.name}" could not be synchronized.`,
          error,
        );
      }
    }
    if (failedWorkspaces.length) {
      showAppAlert(
        t("workspace.alert.environmentSync", {
          workspaces: failedWorkspaces.join(", "),
        }),
      );
    }
  }

  function changeEnvironment(step: 1 | -1) {
    options.environmentActions.cycleEnvironment(step);
  }

  function changeWorkspace(step: 1 | -1) {
    const index = options.app.workspaces.value.findIndex(
      (workspace) => workspace.id === options.app.activeWorkspaceId.value,
    );
    if (index < 0) {
      if (step === 1 && options.app.workspaces.value[0]) {
        options.app.activeWorkspaceId.value = options.app.workspaces.value[0].id;
      }
      return;
    }
    const next = index + step;
    if (next < 0 || next >= options.app.workspaces.value.length) return;
    options.app.activeWorkspaceId.value =
      options.app.workspaces.value[next].id;
  }

  function promptDeleteWorkspaceById(id: string) {
    if (options.app.workspaces.value.length <= 1) return;
    const workspace = options.app.workspaces.value.find(
      (item) => item.id === id,
    );
    if (workspace) options.workspaceActions.promptDeleteWorkspace(workspace);
  }

  watch(
    options.environments.activeEnvId,
    (environmentId, previousEnvironmentId) => {
      if (
        previousEnvironmentId !== undefined &&
        environmentId !== previousEnvironmentId
      ) {
        closeEnvironmentVariableTabs();
      }
    },
    { flush: "sync" },
  );

  return {
    executeDeleteWorkspace,
    executeCreateWorkspace,
    openSettingsTab,
    openDocumentationTab,
    openEnvironmentVariables,
    closeEnvironmentVariableTabs,
    selectEnvironment,
    deleteEnvironmentAndSyncWorkspaces,
    changeEnvironment,
    changeWorkspace,
    promptDeleteWorkspaceById,
  };
}
