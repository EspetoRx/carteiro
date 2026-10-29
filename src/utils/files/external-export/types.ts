import type { AuthConfig, HttpMethod } from "../../../types/requests/http";
import type { Environment } from "../../../types/environments/environment";
import type { Flow } from "../../../types/flows/flow";
import type { Folder, SavedRequest, Workspace } from "../../../types/workspaces/workspace";

export const EXTERNAL_EXPORT_TARGETS = [
  { id: "postman", label: "Postman" },
  { id: "insomnia", label: "Insomnia" },
  { id: "bruno", label: "Bruno" },
  { id: "apidog", label: "Apidog" },
  { id: "paw", label: "Paw" },
  { id: "firecamp", label: "Firecamp" },
  { id: "yaak", label: "Yaak" },
  { id: "api-dash", label: "API Dash" },
  { id: "hoppscotch", label: "Hoppscotch" },
  { id: "httpie", label: "HTTPie" },
  { id: "thunder-client", label: "Thunder Client" },
  { id: "advanced-rest-client", label: "Advanced REST Client" },
  { id: "restfox", label: "Restfox" },
  { id: "posting", label: "Posting" },
  { id: "soapui", label: "SoapUI" },
] as const;

export type ExternalExportTarget = (typeof EXTERNAL_EXPORT_TARGETS)[number]["id"];
export type ExternalExportContext = "request" | "workspace" | "environment" | "flow";

export interface ExternalExportFile {
  name: string;
  content: string;
}

export interface ExternalExportFlowPayload {
  flow: Flow;
  workspace: Workspace;
}

export interface ExternalExportPayloadByContext {
  request: SavedRequest | SavedRequest[];
  workspace: Workspace;
  environment: Environment;
  flow: ExternalExportFlowPayload;
}

export type ExternalExportPayload = ExternalExportPayloadByContext[ExternalExportContext];

export interface ExternalExportRequest {
  id: string;
  folderId: string | null;
  order: number;
  name: string;
  method: HttpMethod;
  url: string;
  queryParams: Array<{ key: string; value: string; enabled: boolean }>;
  headers: Array<{ key: string; value: string; enabled: boolean }>;
  auth: AuthConfig;
  body: string;
  preRequestScript: string;
  testScript: string;
  postRequestScript: string;
}

export interface ExternalExportModel {
  name: string;
  requests: ExternalExportRequest[];
  folders: Folder[];
  environments: Environment[];
  flow?: Flow;
}
