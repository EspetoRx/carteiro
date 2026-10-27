export type DeveloperToolsView =
  | "terminal"
  | "performance"
  | "console"
  | "git-output";
export type GitLogLevel = "trace" | "debug" | "info" | "warn" | "error" | "off";

export interface ConsoleEntry {
  id: string;
  timestamp: number;
  requestName: string;
  message: string;
}

export interface GitOutputEntry {
  id: string;
  timestamp: number;
  level: Exclude<GitLogLevel, "off">;
  command: string;
  message: string;
}
