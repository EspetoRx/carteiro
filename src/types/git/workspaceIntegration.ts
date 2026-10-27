import type { Ref } from "vue";
import type { Tab } from "../app/tab";
import type { Environment } from "../environments/environment";
import type { SavedRequest, Workspace } from "../workspaces/workspace";

export type AddTab = (tab: Pick<Tab, "name"> & Partial<Tab>) => void;

export type GitDiffPayload = {
  path: string;
  original: string;
  modified: string;
  workspaceId: string;
  historyCommit?: {
    parentHash: string | null;
    commitHash: string;
    shortCommitHash: string;
    subject: string;
    author: string;
    email: string;
    date: string;
  };
};

export type GitFilePayload = {
  workspaceId: string;
  rootPath: string;
  path: string;
  content: string;
};

export type MarkdownFilePayload = {
  workspaceId: string;
  rootPath: string;
  fileName: string;
  path?: string;
  contents: string;
};

export type GitWorkspaceIntegrationOptions = {
  workspaces: Ref<Workspace[]>;
  activeWorkspaceId: Ref<string>;
  tabs: Ref<Tab[]>;
  activeTabId: Ref<string>;
  environments: Ref<Environment[]>;
  addNewTab: AddTab;
  handleImportWorkspace: (workspace: Workspace) => void;
  handleCreateWorkspace: (name: string) => boolean;
  onOpenSavedRequest: (request: SavedRequest) => void;
  openFlow: (flowId: string) => void;
  openEnvironmentVariables: (environmentId: string) => void;
};
