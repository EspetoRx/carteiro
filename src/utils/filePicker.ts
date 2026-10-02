// Abre o seletor sem filtro de extensão (no macOS extensões customizadas podem aparecer
// desabilitadas) e valida a extensão depois da escolha.
export async function pickTextFile(
  extension: string,
): Promise<{ path: string; text: string } | null> {
  const { open } = await import("@tauri-apps/plugin-dialog");
  const { readTextFile } = await import("@tauri-apps/plugin-fs");

  const selected = await open({ multiple: false });
  if (!selected) return null;

  const path = Array.isArray(selected) ? selected[0] : selected;
  if (!path.toLowerCase().endsWith(`.${extension}`)) {
    throw new Error(`Only .${extension} files are supported.`);
  }

  return { path, text: await readTextFile(path) };
}
