import type { HttpMethod, KeyValueParam, AuthConfig } from "./http";

export type LeftSidebarTab = "workspaces" | "history" | "environments";

export interface HistoryItem {
  id: string;
  method: HttpMethod;
  url: string;
  timestamp: number;
  status?: number;
  duration?: number;

  // Snapshot dos dados enviados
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
}

export interface Workspace {
  id: string;
  name: string;
  requests: SavedRequest[];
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
