import type {
  ConsoleEntry,
  DeveloperToolsView,
  GitLogLevel,
  GitOutputEntry,
} from "./developerTools";

export interface TerminalPanelProps {
  isOpen: boolean;
  activeView: DeveloperToolsView;
  consoleEntries: ConsoleEntry[];
  gitEntries: GitOutputEntry[];
  gitLogLevel: GitLogLevel;
  memoryUsage: number | null;
  cpuUsage: number | null;
  storageUsage: number | null;
  processId: number | null;
  runtimeSeconds: number;
  openFilesSize: number | null;
  formatBytes: (bytes: number) => string;
}

export interface TerminalPanelEmits {
  (event: "toggle"): void;
  (event: "select-view", view: DeveloperToolsView): void;
  (event: "clear-console"): void;
  (event: "clear-git-output"): void;
  (event: "update-git-log-level", level: GitLogLevel): void;
}

export interface TerminalOutput {
  data: number[];
  exited: boolean;
}

export interface TerminalSessionView {
  id: string;
  number: number;
  starting: boolean;
  started: boolean;
  exited: boolean;
}
