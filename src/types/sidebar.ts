import type { HttpMethod, KeyValueParam, AuthConfig } from "./http";

export type LeftSidebarTab = "workspaces" | "history" | "environments";

export interface HistoryItem {
  id: string;
  method: HttpMethod;
  url: string;
  timestamp: number;
  status?: number;
  duration?: number;

  reqBody?: string;
  queryParams?: KeyValueParam[];
  headerParams?: KeyValueParam[];
  auth?: AuthConfig;
}

export interface SavedRequest {
  id: string;
  name: string;
  method: HttpMethod;
  url: string;
  folderId?: string | null;
}

export interface Folder {
  id: string;
  name: string;
  parentId?: string | null;
}

export interface EnvironmentVariable {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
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
}
