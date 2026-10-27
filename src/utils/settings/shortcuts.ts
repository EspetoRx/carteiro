import { ref } from "vue";
import { invoke, isTauri } from "@tauri-apps/api/core";
import type { MessageKey } from "../../i18n/locales/en";

export type ShortcutPlatform = "macos" | "windows" | "linux";

export interface ShortcutDefinition {
  id: string;
  action: string;
  labelKey: MessageKey;
  defaultBinding: string;
}

const STORAGE_KEY = "carteiro-shortcuts";

export const shortcutDefinitions: readonly ShortcutDefinition[] = [
  { id: "rename-tab", action: "native-menu:rename-tab", labelKey: "tabs.rename", defaultBinding: "mod+alt+r" },
  { id: "duplicate-tab", action: "native-menu:duplicate-tab", labelKey: "tabs.duplicate", defaultBinding: "mod+alt+shift+d" },
  { id: "new-request", action: "native-menu:new-request", labelKey: "file.newRequest", defaultBinding: "mod+n" },
  { id: "paste-request", action: "native-menu:paste-request", labelKey: "file.pasteRequest", defaultBinding: "mod+shift+v" },
  { id: "close-request", action: "native-menu:close-request", labelKey: "file.closeRequest", defaultBinding: "mod+w" },
  { id: "close-all-requests", action: "native-menu:close-all-requests", labelKey: "file.closeAll", defaultBinding: "mod+alt+w" },
  { id: "open-request", action: "native-menu:open-request", labelKey: "file.open", defaultBinding: "mod+o" },
  { id: "save-request", action: "native-menu:save-request", labelKey: "file.save", defaultBinding: "mod+s" },
  { id: "save-multiple-requests", action: "native-menu:save-multiple-requests", labelKey: "file.saveMultiple", defaultBinding: "mod+shift+s" },
  { id: "save-to-collection", action: "native-menu:save-to-collection", labelKey: "file.saveToCollection", defaultBinding: "mod+alt+s" },
  { id: "cookie-manager", action: "native-menu:cookie-manager", labelKey: "cookies.open", defaultBinding: "mod+shift+f3" },
  { id: "new-workspace", action: "native-menu:new-workspace", labelKey: "ws.new", defaultBinding: "mod+shift+n" },
  { id: "clone-workspace-from-git", action: "native-menu:clone-workspace-from-git", labelKey: "ws.cloneFromGit", defaultBinding: "mod+shift+g" },
  { id: "import-workspace", action: "native-menu:import-workspace", labelKey: "ws.import", defaultBinding: "mod+shift+i" },
  { id: "next-workspace", action: "native-menu:next-workspace", labelKey: "ws.next", defaultBinding: "mod+shift+]" },
  { id: "previous-workspace", action: "native-menu:previous-workspace", labelKey: "ws.previous", defaultBinding: "mod+shift+[" },
  { id: "export-workspace", action: "native-menu:export-workspace", labelKey: "ws.export", defaultBinding: "mod+shift+e" },
  { id: "delete-workspace", action: "native-menu:delete-workspace", labelKey: "ws.delete", defaultBinding: "mod+shift+d" },
  { id: "open-documentation", action: "native-menu:open-documentation", labelKey: "app.documentation", defaultBinding: "mod+shift+f1" },
  { id: "release-notes", action: "native-menu:release-notes", labelKey: "app.releaseNotes", defaultBinding: "mod+shift+f4" },
  { id: "open-settings", action: "native-menu:open-settings", labelKey: "app.settings", defaultBinding: "mod+comma" },
  { id: "about-carteiro", action: "native-menu:about-carteiro", labelKey: "app.about", defaultBinding: "mod+shift+f2" },
  { id: "new-environment", action: "native-menu:new-environment", labelKey: "env.new", defaultBinding: "mod+alt+n" },
  { id: "add-variable", action: "native-menu:add-variable", labelKey: "env.addVariable", defaultBinding: "mod+alt+v" },
  { id: "next-environment", action: "native-menu:next-environment", labelKey: "env.next", defaultBinding: "mod+alt+]" },
  { id: "previous-environment", action: "native-menu:previous-environment", labelKey: "env.previous", defaultBinding: "mod+alt+[" },
  { id: "import-environment", action: "native-menu:import-environment", labelKey: "env.import", defaultBinding: "mod+alt+shift+m" },
  { id: "export-active-environment", action: "native-menu:export-active-environment", labelKey: "env.exportActive", defaultBinding: "mod+alt+e" },
  { id: "delete-active-environment", action: "native-menu:delete-active-environment", labelKey: "env.deleteActive", defaultBinding: "mod+alt+backspace" },
  { id: "new-flow", action: "native-menu:new-flow", labelKey: "flow.new", defaultBinding: "mod+alt+f" },
  { id: "import-flow", action: "native-menu:import-flow", labelKey: "flow.import", defaultBinding: "mod+alt+shift+i" },
  { id: "clear-history", action: "native-menu:clear-history", labelKey: "history.clear", defaultBinding: "mod+alt+shift+h" },
];

type StoredShortcuts = Record<string, Partial<Record<ShortcutPlatform, string>>>;

function detectPlatform(): ShortcutPlatform {
  const value = navigator.platform.toLowerCase();
  if (value.startsWith("mac")) return "macos";
  if (value.startsWith("win")) return "windows";
  return "linux";
}

function readStoredShortcuts(): StoredShortcuts {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return {};
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as StoredShortcuts;
  } catch (error) {
    console.error("Unable to read saved shortcuts.", error);
    return {};
  }
}

const storedShortcuts = ref<StoredShortcuts>(readStoredShortcuts());

export function getShortcutBinding(
  id: string,
  platform: ShortcutPlatform = detectPlatform(),
): string {
  const definition = shortcutDefinitions.find((item) => item.id === id);
  return storedShortcuts.value[id]?.[platform] || definition?.defaultBinding || "";
}

export function formatShortcutParts(
  binding: string,
  platform: ShortcutPlatform = detectPlatform(),
): string[] {
  if (!binding) return [];
  return binding.split("+").map((part) => {
    if (part === "mod") return platform === "macos" ? "⌘" : "Ctrl";
    if (part === "alt") return platform === "macos" ? "⌥" : "Alt";
    if (part === "shift") return "⇧";
    if (part === "backspace") return "⌫";
    if (part === "comma") return ",";
    if (part === "space") return "Space";
    return part.length <= 2 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1);
  });
}

export function formatShortcut(
  binding: string,
  platform: ShortcutPlatform = detectPlatform(),
): string {
  if (!binding) return "—";
  return formatShortcutParts(binding, platform).join(platform === "macos" ? "" : "+");
}

function normalizeKey(event: KeyboardEvent): string | null {
  if (event.code === "BracketRight") return "]";
  if (event.code === "BracketLeft") return "[";
  if (event.code === "Comma") return "comma";
  if (event.code === "Backspace") return "backspace";
  if (event.code === "Space") return "space";
  if (event.key.length === 1) return event.key.toLowerCase();
  if (/^F\d+$/.test(event.key)) return event.key.toLowerCase();
  return event.key.toLowerCase().replace(/^arrow/, "arrow-");
}

const MODIFIER_KEYS = new Set([
  "Meta",
  "Control",
  "Alt",
  "Shift",
  "CapsLock",
  "OS",
  "AltGraph",
  "Dead",
]);

export function bindingFromKeyboardEvent(event: KeyboardEvent): string | null {
  if (MODIFIER_KEYS.has(event.key)) return null;
  const key = normalizeKey(event);
  if (!key || (!event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey)) {
    return null;
  }
  return [
    "mod",
    ...(event.altKey ? ["alt"] : []),
    ...(event.shiftKey ? ["shift"] : []),
    key,
  ].join("+");
}

export function matchesShortcut(
  binding: string,
  event: KeyboardEvent,
): boolean {
  return binding === bindingFromKeyboardEvent(event);
}

function nativeAccelerator(binding: string, platform: ShortcutPlatform): string {
  return binding
    .split("+")
    .map((part) => {
      if (part === "mod") return platform === "macos" ? "Cmd" : "Ctrl";
      if (part === "alt") return "Alt";
      if (part === "shift") return "Shift";
      if (part === "backspace") return "Backspace";
      if (part === "comma") return "Comma";
      if (part === "space") return "Space";
      return part.length <= 2 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1);
    })
    .join("+");
}

export function getDefaultBinding(id: string): string {
  return shortcutDefinitions.find((item) => item.id === id)?.defaultBinding || "";
}

export function isShortcutCustomized(
  id: string,
  platform: ShortcutPlatform = detectPlatform(),
): boolean {
  const stored = storedShortcuts.value[id]?.[platform];
  return Boolean(stored) && stored !== getDefaultBinding(id);
}

async function syncNativeShortcuts() {
  if (!isTauri()) return;
  const platform = detectPlatform();
  const shortcuts = Object.fromEntries(
    shortcutDefinitions.map((definition) => [
      definition.id,
      nativeAccelerator(getShortcutBinding(definition.id, platform), platform),
    ]),
  );
  try {
    await invoke("set_native_menu_shortcuts", { shortcuts });
  } catch (error) {
    console.error("Unable to synchronize native menu shortcuts.", error);
  }
}

// Durante a gravação de um atalho, os aceleradores nativos precisam ficar suspensos:
// caso contrário o menu do sistema captura a combinação antes da janela.
export async function suspendNativeShortcuts() {
  if (!isTauri()) return;
  try {
    await invoke("clear_native_menu_shortcuts");
  } catch (error) {
    console.error("Unable to suspend native menu shortcuts.", error);
  }
}

export async function resumeNativeShortcuts() {
  await syncNativeShortcuts();
}

export function useShortcuts() {
  const platform = detectPlatform();

  function updateShortcut(id: string, binding: string, targetPlatform = platform) {
    storedShortcuts.value = {
      ...storedShortcuts.value,
      [id]: {
        ...storedShortcuts.value[id],
        [targetPlatform]: binding,
      },
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(storedShortcuts.value));
    } catch (error) {
      console.error("Unable to save shortcuts.", error);
    }
    void syncNativeShortcuts();
  }

  function resetShortcuts() {
    storedShortcuts.value = {};
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error("Unable to reset shortcuts.", error);
    }
    void syncNativeShortcuts();
  }

  function resetShortcut(id: string, targetPlatform = platform) {
    const entry = { ...storedShortcuts.value[id] };
    delete entry[targetPlatform];
    const next = { ...storedShortcuts.value };
    if (Object.keys(entry).length === 0) {
      delete next[id];
    } else {
      next[id] = entry;
    }
    storedShortcuts.value = next;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(storedShortcuts.value));
    } catch (error) {
      console.error("Unable to reset shortcut.", error);
    }
    void syncNativeShortcuts();
  }

  return {
    platform,
    shortcuts: storedShortcuts,
    updateShortcut,
    resetShortcut,
    resetShortcuts,
    syncNativeShortcuts,
  };
}
