import { performFileOperation } from "../composables/useFileSessions";

export async function pickFilePaths(
  extensions: string[],
  multiple = false,
): Promise<string[]> {
  const { open } = await import("@tauri-apps/plugin-dialog");
  const selected = await open({
    multiple,
    filters: [{ name: "Certificate files", extensions }],
  });
  if (!selected) return [];
  return Array.isArray(selected) ? selected : [selected];
}

export async function pickTextFile(
  extension: string,
): Promise<{ path: string; text: string } | null> {
  const { open } = await import("@tauri-apps/plugin-dialog");
  const { readTextFile } = await import("@tauri-apps/plugin-fs");

  const selected = await open({
    multiple: false,
    filters: [{ name: `Carteiro .${extension}`, extensions: [extension] }],
  });
  if (!selected) return null;

  const path = Array.isArray(selected) ? selected[0] : selected;
  if (!path.toLowerCase().endsWith(`.${extension}`)) {
    throw new Error(`Only .${extension} files are supported.`);
  }

  const text = await performFileOperation(path, "reading", () =>
    readTextFile(path),
  );
  return { path, text };
}
