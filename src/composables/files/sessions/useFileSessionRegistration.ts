import { reactive, watch } from "vue";
import type { FileSessionKind, FileSessionView, RegisteredSession } from "../../../types/files/session";
import { fileName, getSerializedFileSize } from "../../../utils/files/fileSessionMetadata";
import { writeTextFile } from "../../../utils/files/fileSystem";
import { fileSessions, registeredSessions } from "./useFileSessionRegistry";
import { completeFileSessionRecovery, updatePersistedSession } from "./usePersistedFileSessions";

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
