import { ref, watch } from "vue";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import { useI18n } from "../i18n";

export type FileSessionKind = "request" | "workspace" | "environment" | "flow";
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
  lastActivity: number;
  lastSavedAt: number | null;
}

export const fileSessions = ref<FileSessionView[]>([]);

interface RegisteredSession {
  view: FileSessionView;
  stop?: () => void;
  timeout?: ReturnType<typeof setTimeout>;
  revision: number;
  writing: boolean;
  writeAgain: boolean;
  operationCount: number;
  lastError: boolean;
}

const registeredSessions = new Map<string, RegisteredSession>();
let operationSequence = 0;

function fileName(path: string) {
  return path.split(/[\\/]/).pop() || path;
}

function fileKind(path: string): FileSessionKind {
  const extension = path.split(".").pop()?.toLowerCase();
  if (extension === "cwsk") return "workspace";
  if (extension === "cenv") return "environment";
  if (extension === "cflw") return "flow";
  return "request";
}

export function askFileAutoSave(path: string) {
  return window.confirm(
    useI18n().t("file.autoSavePrompt", { name: fileName(path) }),
  );
}

export async function performFileOperation<T>(
  path: string,
  operation: Exclude<FileOperation, "idle" | "pending" | "error">,
  action: () => Promise<T>,
): Promise<T> {
  let session = [...registeredSessions.values()].find(
    (item) => item.view.path === path,
  );
  const isTransient = !session;

  if (!session) {
    const view: FileSessionView = {
      id: `operation:${++operationSequence}`,
      path,
      name: fileName(path),
      kind: fileKind(path),
      operation,
      autoSave: false,
      dirty: false,
      transient: true,
      lastActivity: Date.now(),
      lastSavedAt: null,
    };
    session = {
      view,
      revision: 0,
      writing: false,
      writeAgain: false,
      operationCount: 0,
      lastError: false,
    };
    registeredSessions.set(view.id, session);
    fileSessions.value.push(view);
  }

  session.operationCount += 1;
  session.lastError = false;
  session.view.operation = operation;
  session.view.lastActivity = Date.now();
  const startingRevision = session.revision;

  try {
    const result = await action();
    if (operation === "writing") {
      session.view.lastSavedAt = Date.now();
      if (session.revision === startingRevision) {
        session.view.dirty = false;
      }
    }
    return result;
  } catch (error) {
    session.lastError = true;
    throw error;
  } finally {
    session.operationCount = Math.max(0, session.operationCount - 1);
    if (session.operationCount === 0) {
      session.view.operation = session.lastError ? "error" : "idle";
    }
    if (isTransient) {
      registeredSessions.delete(session.view.id);
      fileSessions.value = fileSessions.value.filter(
        (item) => item.id !== session?.view.id,
      );
    }
  }
}

export function registerFileSession(options: {
  id: string;
  path: string;
  kind: FileSessionKind;
  autoSave: boolean;
  source: () => unknown;
  serialize: () => string;
}) {
  const previous = registeredSessions.get(options.id);
  if (previous) {
    previous.stop?.();
    if (previous.timeout) clearTimeout(previous.timeout);
  }

  const view: FileSessionView = previous?.view ?? {
    id: options.id,
    path: options.path,
    name: fileName(options.path),
    kind: options.kind,
    operation: "idle",
    autoSave: options.autoSave,
    dirty: false,
    transient: false,
    lastActivity: Date.now(),
    lastSavedAt: null,
  };
  Object.assign(view, {
    path: options.path,
    name: fileName(options.path),
    kind: options.kind,
    operation: "idle",
    autoSave: options.autoSave,
    transient: false,
    lastActivity: Date.now(),
  });

  const session: RegisteredSession = {
    view,
    revision: 0,
    writing: false,
    writeAgain: false,
    operationCount: 0,
    lastError: false,
  };
  registeredSessions.set(options.id, session);
  if (!fileSessions.value.some((item) => item.id === options.id)) {
    fileSessions.value.push(view);
  }

  async function writeSession() {
    if (session.writing) {
      session.writeAgain = true;
      return;
    }

    session.writing = true;
    session.writeAgain = false;
    const revision = session.revision;
    view.operation = "writing";
    view.lastActivity = Date.now();

    try {
      await writeTextFile(options.path, options.serialize());
      session.lastError = false;
      view.lastSavedAt = Date.now();
      if (session.revision === revision) view.dirty = false;
    } catch (error) {
      session.lastError = true;
      console.error(`Failed to autosave ${options.path}:`, error);
    } finally {
      session.writing = false;
      if (session.writeAgain || session.revision !== revision) {
        scheduleWrite(0);
      } else {
        view.operation = session.lastError ? "error" : "idle";
      }
    }
  }

  function scheduleWrite(delay = 300) {
    if (session.timeout) clearTimeout(session.timeout);
    session.timeout = setTimeout(() => void writeSession(), delay);
  }

  const stop = watch(
    options.source,
    () => {
      session.revision += 1;
      view.dirty = true;
      view.lastActivity = Date.now();
      session.lastError = false;
      if (options.autoSave) {
        view.operation = "pending";
        scheduleWrite();
      }
    },
    { deep: true },
  );
  session.stop = stop;
}
