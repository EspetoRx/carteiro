import { computed, ref } from "vue";
import type { FileSessionView, RegisteredSession } from "../../../types/files/session";

export const fileSessions = ref<FileSessionView[]>([]);

export const registeredSessions = new Map<string, RegisteredSession>();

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
