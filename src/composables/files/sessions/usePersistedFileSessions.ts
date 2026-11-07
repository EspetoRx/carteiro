import { isTauri } from "@tauri-apps/api/core";
import { ref } from "vue";
import type { PersistedFileSession } from "../../../types/files/session";
import { canRecoverFile, isBrowserPath } from "../../../utils/files/fileSystem";

export const PERSISTED_FILE_SESSIONS_KEY = "carteiro_file_sessions";

export function loadPersistedFileSessions(): PersistedFileSession[] {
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
        ["request", "workspace", "openapi", "environment", "flow"].includes(
          item.kind,
        ),
    );
  } catch (error) {
    console.error("Unable to load persisted file sessions:", error);
    return [];
  }
}

export const persistedFileSessions = ref<PersistedFileSession[]>(
  loadPersistedFileSessions(),
);

export const pendingFileSessionRecoveries = ref<PersistedFileSession[]>([
  ...persistedFileSessions.value,
]);

export function persistFileSessions() {
  try {
    localStorage.setItem(
      PERSISTED_FILE_SESSIONS_KEY,
      JSON.stringify(persistedFileSessions.value),
    );
  } catch (error) {
    console.error("Unable to persist file session references:", error);
  }
}

export function updatePersistedSession(session: PersistedFileSession) {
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
