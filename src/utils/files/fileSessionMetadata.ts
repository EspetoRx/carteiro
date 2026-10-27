import type { FileSessionKind } from "../../types/files/session";

export function getSerializedFileSize(serialize: () => string, path: string) {
  try {
    return new TextEncoder().encode(serialize()).byteLength;
  } catch (error) {
    console.error(`Unable to calculate the size of open file ${path}:`, error);
    return null;
  }
}

export function fileName(path: string) {
  return path.split(/[\\/]/).pop() || path;
}

export function fileKind(path: string): FileSessionKind {
  const extension = path.split(".").pop()?.toLowerCase();
  if (extension === "cwsk") return "workspace";
  if (extension === "cenv") return "environment";
  if (extension === "cflw" || extension === "cflow") return "flow";
  return "request";
}
