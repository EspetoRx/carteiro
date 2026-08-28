export type LeftSidebarTab = "workspaces" | "history" | "environments";

export interface HistoryItem {
  id: string;
  method: string;
  url: string;
  timestamp: number;
  status?: number;
  duration?: number;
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

export interface SavedRequest {
  id: string;
  name: string;
  method: string;
  url: string;
}

export interface Workspace {
  id: string;
  name: string;
  requests: SavedRequest[];
}
