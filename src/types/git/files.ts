import type { Workspace } from "../workspaces/workspace";
import type { Tab } from "../app/tab";

export interface Entry {
  path: string;
  isDirectory: boolean;
}

export interface TreeNode extends Entry {
  name: string;
  children: TreeNode[];
}

export interface FileRow extends Entry {
  kind: "entry";
  label: string;
  depth: number;
  hasChildren: boolean;
}

export interface CreateRow {
  kind: "create";
  path: string;
  depth: number;
  createKind: "file" | "directory";
}

export type TreeRow = FileRow | CreateRow;

export type GitFilesProps = {
  workspace?: Workspace;
  tabs: Tab[];
  activeFilePath?: string;
};
export type GitFilesEmit = {
  (event: "open-file", payload: { workspaceId: string; rootPath: string; path: string; content: string }): void;
  (event: "rename-file", payload: { workspaceId: string; oldPath: string; newPath: string }): void;
  (event: "repository-status", payload: { workspaceId: string; isRepository: boolean; branch: string }): void;
};
