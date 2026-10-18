import { ref } from "vue";
import { useI18n } from "../../../i18n";
import {
  closeFileSession,
  saveFileSessionNow,
  type FileSessionView,
} from "../../files/useFileSessions";

export interface FileClosePrompt {
  session: FileSessionView;
  step: "save" | "memory";
  error: string;
}

export function useFileSessionClose() {
  const { t } = useI18n();
  const fileClosePrompt = ref<FileClosePrompt | null>(null);

  function requestCloseFileSession(session: FileSessionView) {
    if (["reading", "pending", "writing"].includes(session.operation)) return;
    fileClosePrompt.value = {
      session,
      step: session.dirty ? "save" : "memory",
      error: "",
    };
  }

  async function saveFileBeforeClose() {
    const prompt = fileClosePrompt.value;
    if (!prompt) return;
    const saved = await saveFileSessionNow(prompt.session.id);
    if (saved) {
      prompt.step = "memory";
      prompt.error = "";
    } else {
      prompt.error = t("file.closeSaveFailed");
    }
  }

  function closeFileFromMemory(removeFromMemory: boolean) {
    const prompt = fileClosePrompt.value;
    if (!prompt) return;
    if (!closeFileSession(prompt.session.id, removeFromMemory)) {
      prompt.error = t("file.closeRemoveFailed");
      return;
    }
    fileClosePrompt.value = null;
  }

  return {
    fileClosePrompt,
    requestCloseFileSession,
    saveFileBeforeClose,
    closeFileFromMemory,
  };
}
