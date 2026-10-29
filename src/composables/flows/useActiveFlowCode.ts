import { computed, type ComputedRef, type Ref } from "vue";
import type { Tab } from "../../types/app/tab";
import type { Flow } from "../../types/flows/flow";
import type { Workspace, SavedRequest } from "../../types/workspaces/workspace";

export interface ActiveFlowCode {
  flow: Flow;
  requests: Array<SavedRequest & { flowStepNumber: number }>;
  missingRequestIds: string[];
}

export function useActiveFlowCode(options: {
  activeTab: ComputedRef<Tab | null | undefined>;
  workspaces: Ref<Workspace[]>;
  activeWorkspaceId: Ref<string>;
}) {
  return computed<ActiveFlowCode | null>(() => {
    const tab = options.activeTab.value;
    if (!tab?.flowId) return null;
    const workspace =
      options.workspaces.value.find(
        (item) => item.id === (tab.workspaceId || options.activeWorkspaceId.value),
      ) ||
      options.workspaces.value.find((item) =>
        item.flows?.some((flow) => flow.id === tab.flowId),
      );
    const flow = workspace?.flows?.find((item) => item.id === tab.flowId);
    if (!workspace || !flow) return null;

    const requests: ActiveFlowCode["requests"] = [];
    const missingRequestIds: string[] = [];
    flow.steps.forEach((step, index) => {
      const request = workspace.requests.find(
        (item) => item.id === step.requestId,
      );
      if (request) requests.push({ ...request, flowStepNumber: index + 1 });
      else missingRequestIds.push(step.requestId);
    });

    return { flow, requests, missingRequestIds };
  });
}
