import type { ThemeMode } from "../../utils/settings/themes";

export interface StatusBarProps {
  themeMode: ThemeMode;
  requestStatus: { label: string; state: string };
  gitActionStatus?: { message: string; state: "success" | "error" } | null;
  workspaces: Array<{ id: string; name: string }>;
  activeWorkspaceId: string;
  activeEnvironmentName: string;
  environments: Array<{ id: string; name: string }>;
  activeEnvId: string;
  tabCount: number;
  devToolsOpen: boolean;
  gitConnected: boolean;
  gitBranch: string;
}

export interface StatusBarEmits {
  (event: "select-workspace", workspaceId: string): void;
  (event: "select-env", envId: string): void;
  (event: "set-theme", mode: ThemeMode): void;
  (event: "toggle-dev-tools"): void;
}

export type StatusBarMenu =
  | "workspace"
  | "environment"
  | "files"
  | "theme"
  | "language"
  | null;
