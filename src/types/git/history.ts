import type { Tab } from "../app/tab";

export type GitCommit = {
  hash: string;
  shortHash: string;
  author: string;
  email: string;
  date: string;
  subject: string;
  body: string;
};
export type ChangedFile = { path: string; additions: number; deletions: number };
export type DirectoryChanges = {
  path: string;
  files: ChangedFile[];
  additions: number;
  deletions: number;
};

export type GitHistoryProps = {
  tab: Tab;
  refreshKey: number;
};
export type GitHistoryEmit = {
  (event: "open-diff", payload: {
    workspaceId: string;
    path: string;
    original: string;
    modified: string;
    historyCommit?: {
      parentHash: string | null;
      commitHash: string;
      shortCommitHash: string;
      subject: string;
      author: string;
      email: string;
      date: string;
    };
  }): void;
  (event: "open-file-history", payload: {
    workspaceId: string;
    rootPath: string;
    path: string;
  }): void;
};
