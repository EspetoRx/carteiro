import { performFileOperation } from "../../../composables/files/useFileSessions";
import { open, readTextFile } from "../fileSystem";
import { EXTERNAL_IMPORT_EXTENSIONS } from "./index";
import type { ExternalFile } from "./types";

/** Opens files exported by other API clients without registering them for autosave. */
export async function pickExternalFiles(multiple = true): Promise<ExternalFile[]> {
  const selected = await open({
    multiple,
    filters: [{ name: "Exportações de outros clientes de API", extensions: EXTERNAL_IMPORT_EXTENSIONS }],
  });
  if (!selected) return [];
  const paths = Array.isArray(selected) ? selected : [selected];
  return Promise.all(paths.map(async (path) => ({
    path,
    name: path.split(/[/\\]/).pop() || path,
    content: await performFileOperation(path, "reading", () => readTextFile(path)),
  })));
}
