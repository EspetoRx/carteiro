import type { Ref } from "vue";
import type { Environment } from "../../types/environments/environment";
import type { Tab } from "../../types/app/tab";
import type { Workspace } from "../../types/workspaces/workspace";
import { externalRequestFromTab } from "../../utils/files/externalExportPayload";
import type { useExternalExport } from "../files/useExternalExport";

type ExternalExportActions = ReturnType<typeof useExternalExport>;

export function useAppExternalExport(options: {
  tabs: Ref<Tab[]>;
  workspaces: Ref<Workspace[]>;
  activeWorkspaceId: Ref<string>;
  environments: Ref<Environment[]>;
  activeEnvironmentId: Ref<string>;
  actions: ExternalExportActions;
}) {
  function openExternalRequestExport() {
    const requests = options.tabs.value
      .filter((tab) => !tab.documentation && !tab.isSettings)
      .map(externalRequestFromTab);
    if (!requests.length) return;
    options.actions.openExport({
      context: "request",
      name: requests.length === 1 ? requests[0].name : "Requests",
      payload: requests,
    });
  }

  function openExternalWorkspaceExport(
    workspaceId = options.activeWorkspaceId.value,
  ) {
    const workspace = options.workspaces.value.find(
      (item) => item.id === workspaceId,
    );
    if (!workspace) return;
    options.actions.openExport({
      context: "workspace",
      name: workspace.name,
      payload: workspace,
    });
  }

  function openExternalEnvironmentExport(
    environmentId = options.activeEnvironmentId.value,
  ) {
    const environment = options.environments.value.find(
      (item) => item.id === environmentId,
    );
    if (!environment) return;
    options.actions.openExport({
      context: "environment",
      name: environment.name,
      payload: environment,
    });
  }

  function openExternalFlowExport(flowId: string) {
    const owner = options.workspaces.value.find((workspace) =>
      workspace.flows?.some((flow) => flow.id === flowId),
    );
    const flow = owner?.flows?.find((item) => item.id === flowId);
    if (!owner || !flow) return;
    options.actions.openExport({
      context: "flow",
      name: flow.name,
      payload: { flow, workspace: owner },
    });
  }

  return {
    openExternalRequestExport,
    openExternalWorkspaceExport,
    openExternalEnvironmentExport,
    openExternalFlowExport,
  };
}
