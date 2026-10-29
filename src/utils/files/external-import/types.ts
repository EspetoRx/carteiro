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
  /** Secret/sensitive variable in the source app; imported as a masked (`show: false`) variable. */
  secret?: boolean;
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

export type ImportWarningCode =
  | "script-partially-converted"
  | "script-not-converted"
  | "auth-unsupported"
  | "description-dropped"
  | "secret-value-empty";

/** Data from the source app that could not be converted (or was only partially converted). */
export interface ImportWarning {
  code: ImportWarningCode;
  /** Request, folder, environment or variable the warning refers to. */
  subject: string;
  /** Extra information, such as the unsupported auth type. */
  detail?: string;
}

export interface ImportedBundle {
  source: ExternalSourceId;
  name: string;
  folders: ImportedFolder[];
  requests: ImportedRequest[];
  environments: ImportedEnvironment[];
  flows: ImportedFlow[];
  warnings: ImportWarning[];
}

export interface RawParam {
  key: string;
  value: string;
  enabled?: boolean;
  secret?: boolean;
}

/** Script APIs of the source apps (`pm.*`, `insomnia.*`, `bru.*`/`res.*`, `pw.*`). */
export type ScriptDialect = "postman" | "insomnia" | "bruno" | "hoppscotch";

export interface RawScripts {
  dialect: ScriptDialect;
  preRequest?: string;
  /** Test scripts (`pm.test`, Bruno `tests`, Hoppscotch `testScript`). */
  test?: string;
  /** Post-response scripts (Bruno `script:post-response`). */
  postResponse?: string;
}

export interface RawRequest {
  name?: string;
  method?: string;
  url?: string;
  queryParams?: RawParam[];
  headers?: RawParam[];
  auth?: AuthConfig;
  body?: string;
  scripts?: RawScripts;
  /** Documentation of the request in the source app; Carteiro has no equivalent field. */
  description?: string;
}

export interface ExternalFile {
  name: string;
  path: string;
  content: string;
}
