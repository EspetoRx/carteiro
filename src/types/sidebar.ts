/* src/types/sidebar.ts */
import type { HttpMethod, KeyValueParam, AuthConfig } from "./http";
import type { Flow } from "./flow";

export type LeftSidebarTab =
  | "workspaces"
  | "history"
  | "environments"
  | "flows";

export interface HistoryItem {
  id: string;
  method: HttpMethod;
  url: string;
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
  reqBody?: string;
  queryParams?: any[];
  headerParams?: any[];
  auth?: any;
  preRequestScript?: string;
  testScript?: string;
  postRequestScript?: string;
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
  folders: Folder[];
  requests: SavedRequest[];
  environments: Environment[];
  activeEnvId?: string | null;
  flows?: Flow[];
}
