import type { Environment } from "../../../types/environments/environment";
import type { Flow } from "../../../types/flows/flow";
import type { Folder, SavedRequest, Workspace } from "../../../types/workspaces/workspace";
import { requestsInTreeOrder } from "./shared";
import type { ImportedBundle, ImportedRequest } from "./types";

function uniqueId(kind: string) {
  return `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function savedRequest(request: ImportedRequest, id: string, folderId: string | null): SavedRequest {
  return {
    id,
    folderId,
    order: request.order,
    name: request.name,
    method: request.method,
    url: request.url,
    protocol: "http",
    reqBody: request.reqBody,
    queryParams: request.queryParams.map((item) => ({ ...item })),
    headerParams: request.headerParams.map((item) => ({ ...item })),
    auth: { ...request.auth },
    preRequestScript: request.preRequestScript,
    testScript: request.testScript,
    postRequestScript: request.postRequestScript,
  };
}

function flowFrom(name: string, requestIds: string[], delayMs = 0): Flow {
  const now = Date.now();
  return {
    id: uniqueId("flow"),
    name,
    globalDelayMs: delayMs,
    steps: requestIds.map((requestId) => ({
      id: uniqueId("step"),
      requestId,
      delayMs: 0,
      preRequestScript: "",
      testScript: "",
      postRequestScript: "",
    })),
    createdAt: now,
    updatedAt: now,
  };
}

function environmentsFrom(bundle: ImportedBundle): Environment[] {
  return bundle.environments.map((environment) => ({
    id: uniqueId("env"),
    name: environment.name,
    variables: environment.variables.map((variable) => ({
      id: uniqueId("var"),
      key: variable.key,
      value: variable.value,
      enabled: variable.enabled,
      show: !variable.secret,
    })),
  }));
}

/**
 * Selects the bundles that become workspaces. Environment-only exports chosen
 * together with collections (Postman, Thunder Client, Hoppscotch...) are added
 * to every collection of the same selection, as those clients keep
 * environments outside the collection file.
 */
export function workspaceBundles(bundles: ImportedBundle[]): ImportedBundle[] {
  const collections = bundles.filter((bundle) => bundle.requests.length > 0 || bundle.folders.length > 0);
  const environments = bundles
    .filter((bundle) => !collections.includes(bundle))
    .flatMap((bundle) => bundle.environments);
  return collections.map((bundle) => ({
    ...bundle,
    environments: [
      ...bundle.environments,
      ...environments.filter((environment) => !bundle.environments.some((item) => item.name === environment.name)),
    ],
  }));
}

/** Converts every folder, request, environment and explicit flow of an export into a workspace. */
export function bundleToWorkspace(bundle: ImportedBundle): Workspace {
  const folderIds = new Map(bundle.folders.map((folder) => [folder.id, uniqueId("folder")]));
  const requestIds = new Map(bundle.requests.map((request) => [request.id, uniqueId("req")]));
  const folders: Folder[] = bundle.folders.map((folder) => ({
    id: folderIds.get(folder.id)!,
    name: folder.name,
    order: folder.order,
    parentId: folder.parentId ? folderIds.get(folder.parentId) ?? null : null,
  }));
  const requests = bundle.requests.map((request) =>
    savedRequest(
      request,
      requestIds.get(request.id)!,
      request.folderId ? folderIds.get(request.folderId) ?? null : null,
    ),
  );
  const environments = environmentsFrom(bundle);
  return {
    id: uniqueId("ws"),
    name: bundle.name,
    folders,
    requests,
    environments,
    activeEnvId: environments[0]?.id ?? null,
    flows: bundle.flows.map((flow) =>
      flowFrom(flow.name, flow.requestIds.map((id) => requestIds.get(id)!).filter(Boolean), flow.delayMs),
    ),
  };
}

export function bundleToEnvironmentData(bundle: ImportedBundle) {
  return bundle.environments.map((environment) => ({
    name: environment.name,
    variables: environment.variables.map(({ secret, ...variable }) => ({ ...variable, show: !secret })),
  }));
}

/**
 * Builds flows for an existing workspace. Requests used by the flows are added
 * under a folder named after the export; exports without an explicit flow use
 * the collection runner order.
 */
export function bundleToFlows(bundle: ImportedBundle): {
  folder: Folder;
  requests: SavedRequest[];
  flows: Flow[];
} {
  const flows = bundle.flows.length
    ? bundle.flows
    : [{ name: bundle.name, requestIds: requestsInTreeOrder(bundle), delayMs: 0 }];
  const folder: Folder = { id: uniqueId("folder"), name: bundle.name, parentId: null };
  const requestIds = new Map<string, string>();
  const requests: SavedRequest[] = [];
  for (const flow of flows) {
    for (const id of flow.requestIds) {
      if (requestIds.has(id)) continue;
      const request = bundle.requests.find((item) => item.id === id);
      if (!request) continue;
      const savedId = uniqueId("req");
      requestIds.set(id, savedId);
      requests.push({ ...savedRequest(request, savedId, folder.id), order: requests.length });
    }
  }
  return {
    folder,
    requests,
    flows: flows
      .map((flow) => flowFrom(
        flow.name,
        flow.requestIds.map((id) => requestIds.get(id)!).filter(Boolean),
        flow.delayMs,
      ))
      .filter((flow) => flow.steps.length > 0),
  };
}
