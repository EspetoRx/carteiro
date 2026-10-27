import type { Workspace } from "../workspaces/workspace";

export interface GitWorkspaceStatus {
  isRepository: boolean;
  status: string;
  log: string;
  graph: string;
  branch: string;
  branches: string;
  upstream: string;
  tracking: string;
  hasRemote: boolean;
  files: string[];
}

export interface GitBranch {
  name: string;
  current: boolean;
  upstream: string;
  tracking: string;
  hash: string;
  subject: string;
  remote: boolean;
}

export interface ChangedFile {
  code: string;
  path: string;
}

export type CommitAction = "stage-all" | "commit" | "amend" | "commit-push" | "sync";

export interface GitFileDiff {
  original: string;
  modified: string;
}

export interface GitActionField {
  key: string;
  label: string;
  value: string;
  optional?: boolean;
  options?: Array<{ label: string; value: string }>;
}

export interface GitActionDialog {
  title: string;
  submitLabel: string;
  description?: string;
  danger?: boolean;
  fields: GitActionField[];
  onSubmit: (values: Record<string, string>) => Promise<boolean | void>;
}

export type GitLogLevel = "trace" | "debug" | "info" | "warn" | "error" | "off";

export type GitPanelProps = {
  workspace?: Workspace;
  gitLogLevel: GitLogLevel;
};
export type GitPanelEmit = {
  (event: "update-project-path", payload: { workspaceId: string; path: string }): void;
  (event: "reload-workspace", workspace: Workspace): void;
  (event: "open-git-diff", payload: GitFileDiff & { path: string; workspaceId: string }): void;
  (event: "open-git-history", payload: { workspaceId: string; rootPath: string }): void;
  (event: "repository-status", payload: {
    workspaceId: string;
    isRepository: boolean;
    branch: string;
  } | null): void;
  (event: "git-output", entry: {
    id: string;
    timestamp: number;
    level: Exclude<GitLogLevel, "off">;
    command: string;
    message: string;
  }): void;
  (event: "git-status", status: { message: string; state: "success" | "error" }): void;
};
