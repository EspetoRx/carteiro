import { createDOMDownloadablesAdapter } from "./downloadables-dom.mjs";
import { createMacDownloadablesAdapter } from "./downloadables-macos.mjs";
import { createWindowsDownloadablesAdapter } from "./downloadables-windows.mjs";

export function createDownloadablesAdapter(runtime) {
  if (runtime.appleScript) return createMacDownloadablesAdapter(runtime);
  if (!runtime.page && ["win32", "linux"].includes(process.platform)) {
    return createWindowsDownloadablesAdapter(runtime);
  }
  return createDOMDownloadablesAdapter(runtime);
}

export function downloadablesAction(value) {
  if (!["random", "download", "open", "both"].includes(value)) {
    throw new Error(`Invalid Downloadables action: ${value}. Use random|download|open|both.`);
  }
  return value;
}

export function downloadablesActionForTarget(action, target, platform = process.platform) {
  if (target === "desktop" && ["win32", "linux"].includes(platform) && ["random", "both"].includes(action)) {
    return "open";
  }
  return action;
}
