export type FileSessionKind =
  | "request"
  | "workspace"
  | "openapi"
  | "environment"
  | "flow";

export type FileOperation =
  | "idle"
  | "reading"
  | "pending"
  | "writing"
  | "error";

export interface FileSessionView {
  id: string;
  path: string;
  name: string;
  kind: FileSessionKind;
  operation: FileOperation;
  autoSave: boolean;
  dirty: boolean;
  transient: boolean;
  hidden: boolean;
  lastActivity: number;
  lastSavedAt: number | null;
  fileSizeBytes: number | null;
}

export interface PersistedFileSession {
  id: string;
  path: string;
  kind: FileSessionKind;
  autoSave: boolean;
  entityId?: string;
  workspaceId?: string;
  relatedIds?: string[];
}

export interface RegisteredSession {
  view: FileSessionView;
  stop?: () => void;
  timeout?: ReturnType<typeof setTimeout>;
  schedule?: (delay?: number) => void;
  isOpen?: () => boolean;
  ownerId?: string;
  removeFromMemory?: () => boolean | void;
  saveNow?: () => Promise<void>;
  revision: number;
  writing: boolean;
  writeAgain: boolean;
  operationCount: number;
  lastError: boolean;
  lastObservedContent: string;
  lastWrittenContent: string;
  persisted?: PersistedFileSession;
}
