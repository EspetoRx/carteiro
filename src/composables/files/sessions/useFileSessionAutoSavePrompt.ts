import { ref } from "vue";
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
