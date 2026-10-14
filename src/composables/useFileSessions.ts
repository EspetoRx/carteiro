import { computed, reactive, ref, watch } from "vue";
import { writeTextFile, canAutoSaveFile, canRecoverFile, authorizeFileWrite, isBrowserPath } from "../utils/fileSystem";
import { isTauri } from "@tauri-apps/api/core";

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

const PERSISTED_FILE_SESSIONS_KEY = "carteiro_file_sessions";

function loadPersistedFileSessions(): PersistedFileSession[] {
  try {
    const parsed = JSON.parse(
      localStorage.getItem(PERSISTED_FILE_SESSIONS_KEY) || "[]",
    );
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PersistedFileSession =>
        item &&
        typeof item.id === "string" &&
        typeof item.path === "string" &&
        (isTauri() || isBrowserPath(item.path)) &&
        ["request", "workspace", "environment", "flow"].includes(item.kind),
    );
  } catch (error) {
    console.error("Unable to load persisted file sessions:", error);
    return [];
  }
}

const persistedFileSessions = ref<PersistedFileSession[]>(
  loadPersistedFileSessions(),
);
export const pendingFileSessionRecoveries = ref<PersistedFileSession[]>([
  ...persistedFileSessions.value,
]);
export const fileSessions = ref<FileSessionView[]>([]);

interface RegisteredSession {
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

const registeredSessions = new Map<string, RegisteredSession>();
let operationSequence = 0;

function getSerializedFileSize(serialize: () => string, path: string) {
  try {
    return new TextEncoder().encode(serialize()).byteLength;
  } catch (error) {
    console.error(`Unable to calculate the size of open file ${path}:`, error);
    return null;
  }
}

export const totalOpenFileSizeBytes = computed(() => {
  const openSessions = fileSessions.value.filter(
    (view) => !view.hidden && !view.transient,
  );
  let total = 0;
  let openCount = 0;

  for (const view of openSessions) {
    const session = registeredSessions.get(view.id);
    if (!session || !(session.isOpen?.() ?? true)) continue;
    if (view.fileSizeBytes === null) return null;
    total += view.fileSizeBytes;
    openCount += 1;
  }

  return openCount > 0 ? total : null;
});

function persistFileSessions() {
  try {
    localStorage.setItem(
      PERSISTED_FILE_SESSIONS_KEY,
      JSON.stringify(persistedFileSessions.value),
    );
  } catch (error) {
    console.error("Unable to persist file session references:", error);
  }
}

function updatePersistedSession(session: PersistedFileSession) {
  if (!canRecoverFile(session.path)) return;
  const index = persistedFileSessions.value.findIndex(
    (item) => item.id === session.id,
  );
  if (index >= 0) persistedFileSessions.value[index] = session;
  else persistedFileSessions.value.push(session);
  persistFileSessions();
}

export function completeFileSessionRecovery(id: string) {
  pendingFileSessionRecoveries.value =
    pendingFileSessionRecoveries.value.filter((item) => item.id !== id);
}

export function forgetPersistedFileSession(id: string) {
  persistedFileSessions.value = persistedFileSessions.value.filter(
    (item) => item.id !== id,
  );
  completeFileSessionRecovery(id);
  persistFileSessions();
}

function fileName(path: string) {
  return path.split(/[\\/]/).pop() || path;
}

function fileKind(path: string): FileSessionKind {
  const extension = path.split(".").pop()?.toLowerCase();
  if (extension === "cwsk") return "workspace";
  if (extension === "cenv") return "environment";
  if (extension === "cflw" || extension === "cflow") return "flow";
  return "request";
}

export const autoSavePrompt = ref<{
  name: string;
  path: string;
  resolve: (enabled: boolean) => void;
} | null>(null);

export function askFileAutoSave(path: string): Promise<boolean> {
  if (!canAutoSaveFile(path)) return Promise.resolve(false);
  return new Promise((resolve) => {
    autoSavePrompt.value?.resolve(false);
    autoSavePrompt.value = { name: fileName(path), path, resolve };
  });
}

export async function answerAutoSavePrompt(enabled: boolean) {
  const prompt = autoSavePrompt.value;
  autoSavePrompt.value = null;
  if (!prompt) return;
  if (!enabled) {
    prompt.resolve(false);
    return;
  }
  try {
    const authorized = await authorizeFileWrite(prompt.path);
    if (!authorized) alert("O navegador não autorizou o salvamento automático.");
    prompt.resolve(authorized);
  } catch (error) {
    console.error("Unable to authorize file writes:", error);
    alert(`Não foi possível autorizar o salvamento: ${error instanceof Error ? error.message : String(error)}`);
    prompt.resolve(false);
  }
}

export async function setFileSessionAutoSave(id: string, enabled: boolean) {
  const session = registeredSessions.get(id);
  if (!session || session.view.transient) return;
  if (enabled) {
    if (!canAutoSaveFile(session.view.path)) {
      alert("Este navegador importou uma cópia do arquivo. Para salvar as alterações, use Exportar ou Salvar em arquivo.");
      return;
    }
    try {
      if (!await authorizeFileWrite(session.view.path)) {
        alert("O navegador não autorizou o salvamento automático.");
        return;
      }
    } catch (error) {
      console.error("Unable to authorize autosave:", error);
      alert(`Não foi possível autorizar o salvamento: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
  }
  session.view.autoSave = enabled;
  if (session.persisted) {
    session.persisted.autoSave = enabled;
    updatePersistedSession(session.persisted);
  }
  if (enabled && session.view.dirty) {
    session.view.operation = "pending";
    session.schedule?.(0);
  } else if (!enabled) {
    if (session.timeout) clearTimeout(session.timeout);
    if (!session.writing) session.view.operation = "idle";
  }
}

export async function saveFileSessionNow(id: string) {
  const session = registeredSessions.get(id);
  if (!session || session.view.transient) return false;
  if (canAutoSaveFile(session.view.path)) {
    try {
      if (!await authorizeFileWrite(session.view.path)) {
        alert("O navegador não autorizou a gravação.");
        return false;
      }
    } catch (error) {
      console.error("Unable to authorize file save:", error);
      alert(`Não foi possível salvar: ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  }
  if (session.timeout) clearTimeout(session.timeout);
  await session.saveNow?.();
  return !session.view.dirty && session.view.operation !== "error";
}

export function closeFileSession(id: string, removeFromMemory: boolean) {
  const session = registeredSessions.get(id);
  if (!session || session.view.transient) return false;
  if (removeFromMemory && session.removeFromMemory?.() === false) {
    return false;
  }
  unregisterFileSession(id);
  return true;
}

export function unregisterFileSession(id: string) {
  const session = registeredSessions.get(id);
  if (!session) return;
  session.stop?.();
  if (session.timeout) clearTimeout(session.timeout);
  registeredSessions.delete(id);
  fileSessions.value = fileSessions.value.filter((item) => item.id !== id);
  forgetPersistedFileSession(id);
}

export function unregisterFileSessionsByOwner(ownerId: string) {
  for (const [id, session] of [...registeredSessions]) {
    if (session.ownerId === ownerId) unregisterFileSession(id);
  }
}

export const fileAlreadyOpenNotice = ref<{ name: string } | null>(null);

// Avisa e devolve true quando o arquivo já está aberto na aplicação.
export function rejectIfFileAlreadyOpen(path: string) {
  const isOpen = [...registeredSessions.values()].some(
    (session) =>
      !session.view.transient &&
      session.view.path === path &&
      (session.isOpen?.() ?? true),
  );
  if (isOpen) fileAlreadyOpenNotice.value = { name: fileName(path) };
  return isOpen;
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
    const view: FileSessionView = reactive({
      id: `operation:${++operationSequence}`,
      path,
      name: fileName(path),
      kind: fileKind(path),
      operation,
      autoSave: false,
      dirty: false,
      transient: true,
      hidden: true,
      lastActivity: Date.now(),
      lastSavedAt: null,
      fileSizeBytes: null,
    });
    session = {
      view,
      revision: 0,
      writing: false,
      writeAgain: false,
      operationCount: 0,
      lastError: false,
      lastObservedContent: "",
      lastWrittenContent: "",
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
  entityId?: string;
  workspaceId?: string;
  relatedIds?: string[];
  source: () => unknown;
  serialize: () => string;
  isOpen?: () => boolean;
  ownerId?: string;
  removeFromMemory?: () => boolean | void;
}) {
  const initialContent = options.serialize();
  const previous = registeredSessions.get(options.id);
  if (previous) {
    previous.stop?.();
    if (previous.timeout) clearTimeout(previous.timeout);
  }

  const view: FileSessionView =
    previous?.view ??
    reactive({
      id: options.id,
      path: options.path,
      name: fileName(options.path),
      kind: options.kind,
      operation: "idle",
      autoSave: options.autoSave,
      dirty: false,
      transient: false,
      hidden: false,
      lastActivity: Date.now(),
      lastSavedAt: null,
      fileSizeBytes: null,
    });
  Object.assign(view, {
    path: options.path,
    name: fileName(options.path),
    kind: options.kind,
    operation: "idle",
    autoSave: options.autoSave,
    transient: false,
    hidden: false,
    lastActivity: Date.now(),
    fileSizeBytes: getSerializedFileSize(() => initialContent, options.path),
  });

  const session: RegisteredSession = {
    view,
    persisted: {
      id: options.id,
      path: options.path,
      kind: options.kind,
      autoSave: options.autoSave,
      entityId: options.entityId,
      workspaceId: options.workspaceId,
      relatedIds: options.relatedIds,
    },
    revision: 0,
    writing: false,
    writeAgain: false,
    operationCount: 0,
    lastError: false,
    lastObservedContent: initialContent,
    lastWrittenContent: initialContent,
  };
  registeredSessions.set(options.id, session);
  updatePersistedSession(session.persisted!);
  completeFileSessionRecovery(options.id);
  if (!fileSessions.value.some((item) => item.id === options.id)) {
    fileSessions.value.push(view);
  }

  async function writeSession(force = false) {
    if (session.writing) {
      session.writeAgain = true;
      return;
    }
    if (!force && !view.autoSave) return;

    session.writing = true;
    session.writeAgain = false;
    const revision = session.revision;
    view.operation = "writing";
    view.lastActivity = Date.now();

    try {
      const content = options.serialize();
      if (content === session.lastWrittenContent) {
        if (session.revision === revision) view.dirty = false;
        return;
      }
      await writeTextFile(options.path, content);
      session.lastObservedContent = content;
      session.lastWrittenContent = content;
      session.lastError = false;
      view.lastSavedAt = Date.now();
      if (session.revision === revision) view.dirty = false;
    } catch (error) {
      session.lastError = true;
      console.error(`Failed to autosave ${options.path}:`, error);
    } finally {
      session.writing = false;
      if (
        view.autoSave &&
        (session.writeAgain || session.revision !== revision)
      ) {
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
      const content = options.serialize();
      if (content === session.lastObservedContent) return;
      session.lastObservedContent = content;
      view.fileSizeBytes = getSerializedFileSize(
        () => content,
        options.path,
      );
      session.revision += 1;
      view.dirty = true;
      view.lastActivity = Date.now();
      session.lastError = false;
      if (view.autoSave) {
        view.operation = "pending";
        scheduleWrite();
      }
    },
    { deep: true },
  );
  session.stop = stop;
  session.schedule = scheduleWrite;
  session.isOpen = options.isOpen;
  session.ownerId = options.ownerId;
  session.removeFromMemory = options.removeFromMemory;
  session.saveNow = () => writeSession(true);
}
