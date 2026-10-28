import { ref } from "vue";
import { useI18n } from "../../../i18n";
import { showAppAlert } from "../../app/useAppAlerts";
import { fileName } from "../../../utils/files/fileSessionMetadata";
import { authorizeFileWrite, canAutoSaveFile } from "../../../utils/files/fileSystem";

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
  const { t } = useI18n();
  const prompt = autoSavePrompt.value;
  autoSavePrompt.value = null;
  if (!prompt) return;
  if (!enabled) {
    prompt.resolve(false);
    return;
  }
  try {
    const authorized = await authorizeFileWrite(prompt.path);
    if (!authorized) showAppAlert(t("files.alert.autoSaveDenied"));
    prompt.resolve(authorized);
  } catch (error) {
    console.error("Unable to authorize file writes:", error);
    showAppAlert(
      t("files.alert.permissionError", {
        error: error instanceof Error ? error.message : String(error),
      }),
    );
    prompt.resolve(false);
  }
}
