import type { AuthConfig, HttpMethod, ParamItem } from "../../../types/requests/http";

export type ExternalSourceId =
  | "postman"
  | "insomnia"
  | "bruno"
  | "apidog"
  | "paw"
  | "firecamp"
  | "yaak"
  | "api-dash"
  | "hoppscotch"
  | "httpie"
  | "thunder-client"
  | "advanced-rest-client"
  | "restfox"
  | "posting"
  | "soapui"
  | "har";

export type VariableSyntax =
  | "mustache"
  | "insomnia"
  | "yaak"
  | "hoppscotch"
  | "dollar"
  | "soapui";

export interface ImportedFolder {
  id: string;
  name: string;
  parentId: string | null;
  order: number;
}

export interface ImportedRequest {
  id: string;
  folderId: string | null;
  order: number;
  name: string;
  method: HttpMethod;
  protocol: "http";
  url: string;
  queryParams: ParamItem[];
  headerParams: ParamItem[];
  auth: AuthConfig;
  reqBody: string;
  preRequestScript: string;
  testScript: string;
  postRequestScript: string;
}

export interface ImportedVariable {
  key: string;
  value: string;
  enabled: boolean;
}

export interface ImportedEnvironment {
  name: string;
  variables: ImportedVariable[];
}

export interface ImportedFlow {
  name: string;
  requestIds: string[];
  delayMs: number;
}

export interface ImportedBundle {
  source: ExternalSourceId;
  name: string;
  folders: ImportedFolder[];
  requests: ImportedRequest[];
  environments: ImportedEnvironment[];
  flows: ImportedFlow[];
}

export interface RawParam {
  key: string;
  value: string;
  enabled?: boolean;
}

export interface RawRequest {
  name?: string;
  method?: string;
  url?: string;
  queryParams?: RawParam[];
  headers?: RawParam[];
  auth?: AuthConfig;
  body?: string;
}

export interface ExternalFile {
  name: string;
  path: string;
  content: string;
}
