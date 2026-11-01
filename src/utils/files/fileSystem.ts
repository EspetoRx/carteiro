import { isTauri } from "@tauri-apps/api/core";
import { join as nativeJoin } from "@tauri-apps/api/path";
import { open as nativeOpen, save as nativeSave } from "@tauri-apps/plugin-dialog";
import {
  readFile as nativeReadFile,
  readTextFile as nativeReadTextFile,
  writeTextFile as nativeWriteTextFile,
} from "@tauri-apps/plugin-fs";
import { showAppAlert } from "../../composables/app/useAppAlerts";
import { confirmAppAction } from "../../composables/app/useAppConfirmations";
import type {
  ConfirmDialogOptions,
  OpenDialogOptions,
  SaveDialogOptions,
} from "@tauri-apps/plugin-dialog";

interface BrowserFileHandle {
  kind: "file";
  name: string;
  isSameEntry(other: BrowserFileHandle): Promise<boolean>;
  getFile(): Promise<File>;
  createWritable(): Promise<{ write(content: string): Promise<void>; close(): Promise<void>; abort(): Promise<void> }>;
  queryPermission(options: { mode: "read" | "readwrite" }): Promise<PermissionState>;
  requestPermission(options: { mode: "read" | "readwrite" }): Promise<PermissionState>;
}

interface BrowserDirectoryHandle {
  kind: "directory";
  name: string;
  getDirectoryHandle(name: string, options?: { create: boolean }): Promise<BrowserDirectoryHandle>;
  getFileHandle(name: string, options?: { create: boolean }): Promise<BrowserFileHandle>;
}

interface BrowserPickers {
  showOpenFilePicker?: (options: object) => Promise<BrowserFileHandle[]>;
  showSaveFilePicker?: (options: object) => Promise<BrowserFileHandle>;
  showDirectoryPicker?: (options: object) => Promise<BrowserDirectoryHandle>;
}

type BrowserEntry = BrowserFileHandle | BrowserDirectoryHandle | File | Map<string, File> | { downloadName: string };
const entries = new Map<string, BrowserEntry>();
const persistentPaths = new Set<string>();
const prefix = "browser-file://";
const pickers = () => window as Window & BrowserPickers;

export const supportsDirectoryWriting = () => isTauri() || Boolean(pickers().showDirectoryPicker);
export const isBrowserPath = (path: string) => path.startsWith(prefix);
export const canAutoSaveFile = (path: string) => {
  const entry = entries.get(path);
  return isTauri() || Boolean(entry && "kind" in entry && entry.kind === "file");
};
export const canRecoverFile = (path: string) => isTauri() || persistentPaths.has(path);

let database: Promise<IDBDatabase> | undefined;
function openDatabase() {
  return database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("carteiro-file-handles", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("handles");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function storeHandle(path: string, handle: BrowserFileHandle) {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction("handles", "readwrite");
      transaction.objectStore("handles").put(handle, path);
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
    persistentPaths.add(path);
  } catch (error) {
    console.warn("File access is available only until this page is closed; unable to persist the handle:", error);
  }
}

async function getEntry(path: string): Promise<BrowserEntry> {
  const existing = entries.get(path);
  if (existing) return existing;
  if (!isBrowserPath(path)) throw new Error("Reabra este arquivo usando o seletor do navegador; caminhos desktop não são acessíveis na web.");
  const db = await openDatabase();
  const handle = await new Promise<BrowserFileHandle | undefined>((resolve, reject) => {
    const request = db.transaction("handles").objectStore("handles").get(path);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  if (!handle) throw new Error("O acesso a este arquivo expirou. Abra-o novamente no menu Arquivo.");
  entries.set(path, handle);
  persistentPaths.add(path);
  return handle;
}

async function registerEntry(entry: BrowserEntry, name: string) {
  if ("kind" in entry && entry.kind === "file") {
    for (const [path, existing] of entries) {
      if ("kind" in existing && existing.kind === "file" &&
        await entry.isSameEntry(existing)) {
        entries.set(path, entry);
        await storeHandle(path, entry);
        return path;
      }
    }
  }
  const path = `${prefix}${crypto.randomUUID()}/${name}`;
  entries.set(path, entry);
  if ("kind" in entry && entry.kind === "file") await storeHandle(path, entry);
  return path;
}

function pickerTypes(filters: OpenDialogOptions["filters"]) {
  return filters?.filter((filter) => !filter.extensions.includes("*")).map((filter) => ({
    description: filter.name,
    accept: { "application/octet-stream": filter.extensions.map((extension) => `.${extension}`) },
  }));
}

function inputFiles(options: OpenDialogOptions): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = options.multiple || Boolean(options.directory);
    input.hidden = true;
    if (options.directory) input.setAttribute("webkitdirectory", "");
    else input.accept = options.filters?.flatMap((filter) =>
      filter.extensions.map((extension) => extension === "*" ? "" : `.${extension}`),
    ).join(",") || "";
    const finish = (files: File[]) => {
      input.remove();
      resolve(files);
    };
    input.addEventListener("change", () => finish(Array.from(input.files || [])), { once: true });
    input.addEventListener("cancel", () => finish([]), { once: true });
    document.body.appendChild(input);
    input.click();
  });
}

export async function open(
  options: OpenDialogOptions & { directoryAccess?: "read" | "readwrite" } = {},
): Promise<string | string[] | null> {
  if (isTauri()) {
    const { directoryAccess: _directoryAccess, ...nativeOptions } = options;
    return nativeOpen(nativeOptions);
  }
  try {
    if (options.directory && pickers().showDirectoryPicker) {
      const handle = await pickers().showDirectoryPicker!({ mode: options.directoryAccess || "readwrite" });
      return registerEntry(handle, handle.name);
    }
    if (!options.directory && pickers().showOpenFilePicker) {
      const handles = await pickers().showOpenFilePicker!({
        multiple: options.multiple ?? false,
        types: pickerTypes(options.filters),
      });
      const paths = await Promise.all(handles.map((handle) => registerEntry(handle, handle.name)));
      return options.multiple ? paths : paths[0] || null;
    }
    const files = await inputFiles(options);
    if (!files.length) return null;
    if (options.directory) {
      const rootName = files[0].webkitRelativePath.split("/")[0];
      const directory = new Map(files.map((file) => [
        file.webkitRelativePath.split("/").slice(1).join("/"), file,
      ]));
      return registerEntry(directory, rootName);
    }
    const paths = await Promise.all(files.map((file) => registerEntry(file, file.name)));
    return options.multiple ? paths : paths[0];
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return null;
    throw error;
  }
}

export async function save(options: SaveDialogOptions = {}): Promise<string | null> {
  if (isTauri()) return nativeSave(options);
  let name = options.defaultPath?.split(/[/\\]/).pop() || "carteiro.json";
  const extension = options.filters?.[0]?.extensions[0];
  if (extension && extension !== "*" && !name.toLowerCase().endsWith(`.${extension}`)) name += `.${extension}`;
  try {
    if (pickers().showSaveFilePicker) {
      const handle = await pickers().showSaveFilePicker!({
        suggestedName: name,
        types: pickerTypes(options.filters),
      });
      return registerEntry(handle, handle.name);
    }
    return registerEntry({ downloadName: name }, name);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return null;
    throw error;
  }
}

export async function join(root: string, ...parts: string[]): Promise<string> {
  if (isTauri()) return nativeJoin(root, ...parts);
  if (parts.some((part) => !part || part === "." || part === ".." || /[/\\]/.test(part))) {
    throw new Error("Invalid relative file path.");
  }
  return `${root}/${parts.join("/")}`;
}

async function resolveEntry(path: string, create = false): Promise<BrowserEntry> {
  if (entries.has(path)) return entries.get(path)!;
  for (const [root, entry] of entries) {
    if (!path.startsWith(`${root}/`)) continue;
    const relative = path.slice(root.length + 1);
    if (entry instanceof Map) {
      const file = entry.get(relative);
      if (!file) throw new Error(`Arquivo não encontrado na pasta selecionada: ${relative}`);
      return file;
    }
    if ("kind" in entry && entry.kind === "directory") {
      const parts = relative.split("/");
      let directory = entry;
      for (const part of parts.slice(0, -1)) directory = await directory.getDirectoryHandle(part, { create });
      const handle = await directory.getFileHandle(parts[parts.length - 1], { create });
      entries.set(path, handle);
      return handle;
    }
  }
  return getEntry(path);
}

export async function readFileData(
  path: string,
): Promise<{ bytes: Uint8Array; contentType: string }> {
  if (isTauri()) {
    const bytes = await nativeReadFile(path);
    return { bytes, contentType: "application/octet-stream" };
  }
  const entry = await resolveEntry(path);
  if ("kind" in entry && entry.kind === "file" &&
      await entry.queryPermission({ mode: "read" }) !== "granted") {
    throw new Error("Autorize o acesso reabrindo este arquivo pelo seletor.");
  }
  const file = entry instanceof File
    ? entry
    : "kind" in entry && entry.kind === "file"
      ? await entry.getFile()
      : null;
  if (!file) throw new Error("O item selecionado não é um arquivo legível.");
  return {
    bytes: new Uint8Array(await file.arrayBuffer()),
    contentType: file.type || "application/octet-stream",
  };
}

export async function readTextFile(path: string): Promise<string> {
  if (isTauri()) return nativeReadTextFile(path);
  const entry = await resolveEntry(path);
  if (entry instanceof File) return entry.text();
  if ("kind" in entry && entry.kind === "file") {
    if (await entry.queryPermission({ mode: "read" }) !== "granted") {
      throw new Error("Autorize o acesso reabrindo este arquivo pelo menu Arquivo.");
    }
    return (await entry.getFile()).text();
  }
  throw new Error("O item selecionado não é um arquivo legível.");
}

export async function authorizeFileWrite(path: string): Promise<boolean> {
  if (isTauri()) return true;
  const entry = await resolveEntry(path);
  return "kind" in entry && entry.kind === "file" &&
    await entry.requestPermission({ mode: "readwrite" }) === "granted";
}

export async function writeTextFile(path: string, content: string): Promise<void> {
  if (isTauri()) return nativeWriteTextFile(path, content);
  const entry = await resolveEntry(path, true);
  if ("kind" in entry && entry.kind === "file") {
    if (await entry.queryPermission({ mode: "readwrite" }) !== "granted") {
      throw new Error("O navegador não autorizou a gravação. Reabra o arquivo e autorize o salvamento automático.");
    }
    const writable = await entry.createWritable();
    try {
      await writable.write(content);
      await writable.close();
    } catch (error) {
      try {
        await writable.abort();
      } catch (abortError) {
        console.error("Unable to abort the failed file write:", abortError);
      }
      throw error;
    }
    return;
  }
  const name = "downloadName" in entry ? entry.downloadName : entry instanceof File ? entry.name : null;
  if (!name) throw new Error("A pasta selecionada não permite gravação neste navegador.");
  const url = URL.createObjectURL(new Blob([content], { type: "application/json;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const ask: typeof import("@tauri-apps/plugin-dialog").ask = async (
  text,
  options,
) => {
  const dialogOptions: string | ConfirmDialogOptions | undefined = options;
  const settings =
    typeof dialogOptions === "string" ? { title: dialogOptions } : dialogOptions;
  return confirmAppAction(text, {
    title: settings?.title,
    confirmLabel:
      typeof settings === "object" ? settings?.okLabel : undefined,
    cancelLabel:
      typeof settings === "object" ? settings?.cancelLabel : undefined,
    danger:
      typeof settings === "object" &&
      (settings?.kind === "warning" || settings?.kind === "error"),
  });
};

export const message: typeof import("@tauri-apps/plugin-dialog").message = async (text, _options) => {
  showAppAlert(text);
  return "Ok";
};
