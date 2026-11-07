import { reactive, ref } from "vue";
import { useI18n } from "../../i18n";
import { showAppAlert } from "../app/useAppAlerts";
import type { FileOperation, FileSessionView } from "../../types/files/session";
import { fileKind, fileName } from "../../utils/files/fileSessionMetadata";
import { authorizeFileWrite, canAutoSaveFile } from "../../utils/files/fileSystem";
import { fileSessions, registeredSessions } from "./sessions/useFileSessionRegistry";
import { forgetPersistedFileSession, updatePersistedSession } from "./sessions/usePersistedFileSessions";

let operationSequence = 0;

export async function setFileSessionAutoSave(id: string, enabled: boolean) {
  const { t } = useI18n();
  const session = registeredSessions.get(id);
  if (!session || session.view.transient) return;
  if (enabled) {
    if (!canAutoSaveFile(session.view.path)) {
      showAppAlert(t("files.alert.autoSaveUnsupported"));
      return;
    }
    try {
      if (!await authorizeFileWrite(session.view.path)) {
        showAppAlert(t("files.alert.autoSaveDenied"));
        return;
      }
    } catch (error) {
      console.error("Unable to authorize autosave:", error);
      showAppAlert(
        t("files.alert.permissionError", {
          error: error instanceof Error ? error.message : String(error),
        }),
      );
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
  const { t } = useI18n();
  const session = registeredSessions.get(id);
  if (!session || session.view.transient) return false;
  if (canAutoSaveFile(session.view.path)) {
    try {
      if (!await authorizeFileWrite(session.view.path)) {
        showAppAlert(t("files.alert.writeDenied"));
        return false;
      }
    } catch (error) {
      console.error("Unable to authorize file save:", error);
      showAppAlert(
        t("files.alert.saveError", {
          error: error instanceof Error ? error.message : String(error),
        }),
      );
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
export type { FileOperation, FileSessionKind, FileSessionView, PersistedFileSession } from "../../types/files/session";
export { answerAutoSavePrompt, askFileAutoSave, autoSavePrompt } from "./sessions/useFileSessionAutoSavePrompt";
export { registerFileSession } from "./sessions/useFileSessionRegistration";
export { fileSessions, totalOpenFileSizeBytes } from "./sessions/useFileSessionRegistry";
export { completeFileSessionRecovery, forgetPersistedFileSession, pendingFileSessionRecoveries } from "./sessions/usePersistedFileSessions";
