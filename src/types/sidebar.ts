/* src/types/sidebar.ts */
import type { HttpMethod, KeyValueParam, AuthConfig } from "./http";
import type { Flow } from "./flow";
import type { ProtocolType } from "./protocol";

export type LeftSidebarTab =
  | "workspaces"
  | "history"
  | "environments"
  | "flows"
  | "git"
  | "git-files";

export interface HistoryItem {
  id: string;
  method: HttpMethod;
  url: string;
  protocol?: ProtocolType;
  title?: string;
  flowName?: string;
  flowId?: string;
  timestamp: number;
  status?: number;
  duration?: number;

  reqBody?: string;
  queryParams?: KeyValueParam[];
  headerParams?: KeyValueParam[];
  auth?: AuthConfig;
}

// Exemplo de como SavedRequest deve ficar em src/types/sidebar.ts
export interface SavedRequest {
  id: string;
  folderId: string | null;
  order?: number;
  name: string;
  method: HttpMethod;
  url: string;
  protocol?: ProtocolType;
  reqBody?: string;
  queryParams?: any[];
  headerParams?: any[];
  auth?: any;
  preRequestScript?: string;
  testScript?: string;
  postRequestScript?: string;
  protocolConfig?: Record<string, any>;
}

export interface Folder {
  id: string;
  name: string;
  order?: number;
  parentId?: string | null;
}

export interface EnvironmentVariable {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
  show?: boolean;
}

export interface Environment {
  id: string;
  name: string;
  variables: EnvironmentVariable[];
}

export interface Workspace {
  id: string;
  name: string;
  projectPath?: string;
  projectPathSelected?: boolean;
  projectInitialized?: boolean;
  folders: Folder[];
  requests: SavedRequest[];
  environments: Environment[];
  activeEnvId?: string | null;
  flows?: Flow[];
}
