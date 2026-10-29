import type { AuthConfig } from "../../../types/requests/http";
import type { Environment } from "../../../types/environments/environment";
import type { Flow } from "../../../types/flows/flow";
import type { Folder, Workspace } from "../../../types/workspaces/workspace";
import { serializeEnvironmentFormat, serializeFormat, type ExportFormat } from "./formats";
import {
  EXTERNAL_EXPORT_TARGETS,
  type ExternalExportContext,
  type ExternalExportFile,
  type ExternalExportModel,
  type ExternalExportPayloadByContext,
  type ExternalExportRequest,
  type ExternalExportTarget,
} from "./types";

export {
  EXTERNAL_EXPORT_TARGETS,
  type ExternalExportContext,
  type ExternalExportFile,
  type ExternalExportFlowPayload,
  type ExternalExportPayload,
  type ExternalExportPayloadByContext,
  type ExternalExportRequest,
  type ExternalExportTarget,
} from "./types";

type RecordValue = Record<string, unknown>;
const SEPARATE_ENVIRONMENT_TARGETS = new Set<ExternalExportTarget>([
  "postman",
  "apidog",
  "hoppscotch",
  "api-dash",
  "posting",
]);

function isRecord(value: unknown): value is RecordValue {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function string(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function records(value: unknown): RecordValue[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

function normalizeParams(value: unknown): ExternalExportRequest["queryParams"] {
  if (Array.isArray(value)) {
    return records(value).flatMap((item) => {
      const key = string(item.key ?? item.name);
      if (!key) return [];
      return [{
        key,
        value: typeof item.value === "string" ? item.value : String(item.value ?? ""),
        enabled: item.enabled !== false && item.disabled !== true && item.isDisabled !== true,
      }];
    });
  }
  if (isRecord(value)) {
    return Object.entries(value).map(([key, item]) => ({
      key,
      value: typeof item === "string" ? item : String(item ?? ""),
      enabled: true,
    }));
  }
  return [];
}

function normalizeAuth(value: unknown): AuthConfig {
  if (!isRecord(value) || typeof value.type !== "string") return { type: "none" };
  const allowed = new Set([
    "none", "bearer", "basic", "apiKey", "oauth2", "jwtBearer", "digest", "oauth1",
    "hawk", "awsSignature", "ntlm", "edgegrid",
  ]);
  if (!allowed.has(value.type)) return { type: "none" };
  return { ...value, type: value.type } as AuthConfig;
}

function normalizeRequest(value: unknown, index: number, folderId: string | null = null): ExternalExportRequest {
  if (!isRecord(value) || typeof value.method !== "string" || typeof value.url !== "string") {
    throw new TypeError(`Invalid request payload at index ${index}: expected a SavedRequest with method and URL.`);
  }
  const body = value.reqBody ?? value.body;
  return {
    id: string(value.id, `request-${index + 1}`),
    folderId: typeof value.folderId === "string" ? value.folderId : folderId,
    order: typeof value.order === "number" && Number.isFinite(value.order) ? value.order : index,
    name: string(value.name, `Request ${index + 1}`),
    method: value.method,
    url: value.url,
    queryParams: normalizeParams(value.queryParams),
    headers: normalizeParams(value.headerParams ?? value.headers),
    auth: normalizeAuth(value.auth),
    body: typeof body === "string" ? body : "",
    preRequestScript: string(value.preRequestScript),
    testScript: string(value.testScript),
    postRequestScript: string(value.postRequestScript),
  };
}

function normalizeFolder(value: RecordValue, index: number): Folder {
  return {
    id: string(value.id, `folder-${index + 1}`),
    name: string(value.name, `Folder ${index + 1}`),
    order: typeof value.order === "number" && Number.isFinite(value.order) ? value.order : index,
    parentId: typeof value.parentId === "string" ? value.parentId : null,
  };
}

function normalizeEnvironment(value: unknown, index: number): Environment {
  if (!isRecord(value)) throw new TypeError(`Invalid environment payload at index ${index}.`);
  const variables = records(value.variables).flatMap((variable) => {
    const key = string(variable.key);
    if (!key) return [];
    return [{
      id: string(variable.id, `variable-${index + 1}-${key}`),
      key,
      value: typeof variable.value === "string" ? variable.value : String(variable.value ?? ""),
      enabled: variable.enabled !== false,
      show: variable.show !== false,
    }];
  });
  if (!Array.isArray(value.variables)) throw new TypeError("Invalid environment payload: variables must be an array.");
  return { id: string(value.id, `environment-${index + 1}`), name: string(value.name, `Environment ${index + 1}`), variables };
}

function normalizeWorkspace(value: unknown): Workspace {
  if (!isRecord(value) || !Array.isArray(value.requests) || !Array.isArray(value.folders) || !Array.isArray(value.environments)) {
    throw new TypeError("Invalid workspace payload: expected a Workspace with requests, folders and environments.");
  }
  return {
    ...(value as unknown as Workspace),
    id: string(value.id, "workspace"),
    name: string(value.name, "Workspace"),
    folders: records(value.folders).map(normalizeFolder),
    requests: records(value.requests).map((request, index) => normalizeRequest(request, index)),
    environments: value.environments.map(normalizeEnvironment),
  };
}

function normalizeFlowPayload(value: unknown): { flow: Flow; workspace: Workspace } {
  if (!isRecord(value) || !isRecord(value.flow) || !Array.isArray(value.flow.steps)) {
    throw new TypeError("Invalid flow payload: expected { flow: Flow, workspace: Workspace }.");
  }
  const workspace = normalizeWorkspace(value.workspace);
  const flow = value.flow as unknown as Flow;
  if (typeof flow.name !== "string") throw new TypeError("Invalid flow payload: flow.name must be a string.");
  return { flow, workspace };
}

function modelForRequest(payload: unknown): ExternalExportModel {
  const source = Array.isArray(payload) ? payload : [payload];
  if (!source.length) throw new TypeError("Request export requires at least one SavedRequest.");
  const requests = source.map((request, index) => normalizeRequest(request, index, null));
  return {
    name: requests.length === 1 ? requests[0].name : "Requests",
    requests: requests.map((request, index) => ({ ...request, folderId: null, order: index })),
    folders: [],
    environments: [],
  };
}

function modelForWorkspace(payload: unknown): ExternalExportModel {
  const workspace = normalizeWorkspace(payload);
  return {
    name: workspace.name,
    requests: workspace.requests.map((request, index) => normalizeRequest(request, index)),
    folders: workspace.folders,
    environments: workspace.environments,
  };
}

function modelForEnvironment(payload: unknown): ExternalExportModel {
  const environment = normalizeEnvironment(payload, 0);
  return { name: environment.name, requests: [], folders: [], environments: [environment] };
}

function modelForFlow(payload: unknown): ExternalExportModel {
  const { flow, workspace } = normalizeFlowPayload(payload);
  const requestsInWorkspace = workspace.requests.map((request, index) => normalizeRequest(request, index));
  const byId = new Map(requestsInWorkspace.map((request) => [request.id, request]));
  const requests = flow.steps.flatMap((step, index) => {
    const source = byId.get(step.requestId);
    if (!source) return [];
    return [{
      ...source,
      id: `flow-step-${index + 1}-${source.id}`,
      folderId: `flow-folder-${flow.id}`,
      order: index,
    }];
  });
  const folder: Folder = {
    id: `flow-folder-${flow.id}`,
    name: flow.name,
    order: 0,
    parentId: null,
  };
  return {
    name: workspace.name || flow.name,
    requests,
    folders: [folder],
    environments: workspace.environments,
    flow,
  };
}

function outputFormat(target: ExternalExportTarget): ExportFormat {
  return target === "apidog" ? "postman" : target;
}

function validateTarget(target: ExternalExportTarget): void {
  if (!EXTERNAL_EXPORT_TARGETS.some((item) => item.id === target)) {
    throw new TypeError(`Unsupported external export target: ${String(target)}.`);
  }
}

export function serializeExternalExport(
  target: ExternalExportTarget,
  context: "request",
  payload: unknown,
): ExternalExportFile[];
export function serializeExternalExport(
  target: ExternalExportTarget,
  context: "workspace",
  payload: unknown,
): ExternalExportFile[];
export function serializeExternalExport(
  target: ExternalExportTarget,
  context: "environment",
  payload: unknown,
): ExternalExportFile[];
export function serializeExternalExport(
  target: ExternalExportTarget,
  context: "flow",
  payload: unknown,
): ExternalExportFile[];
export function serializeExternalExport(
  target: ExternalExportTarget,
  context: ExternalExportContext,
  payload: unknown,
): ExternalExportFile[];
export function serializeExternalExport(
  target: ExternalExportTarget,
  context: ExternalExportContext,
  payload: unknown,
): ExternalExportFile[] {
  validateTarget(target);
  const format = outputFormat(target);
  let model: ExternalExportModel;
  switch (context) {
    case "request":
      model = modelForRequest(payload);
      return serializeFormat(format, model);
    case "environment": {
      model = modelForEnvironment(payload);
      return model.environments.map((environment) => serializeEnvironmentFormat(format, environment));
    }
    case "workspace":
      model = modelForWorkspace(payload);
      return [
        ...serializeFormat(format, model),
        ...(SEPARATE_ENVIRONMENT_TARGETS.has(target)
          ? model.environments.map((environment) => serializeEnvironmentFormat(format, environment))
          : []),
      ];
    case "flow":
      model = modelForFlow(payload);
      return [
        ...serializeFormat(format, model),
        ...(SEPARATE_ENVIRONMENT_TARGETS.has(target)
          ? model.environments.map((environment) => serializeEnvironmentFormat(format, environment))
          : []),
      ];
    default:
      return [];
  }
}
