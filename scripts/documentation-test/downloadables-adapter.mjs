import { createDOMDownloadablesAdapter } from "./downloadables-dom.mjs";
import { createMacDownloadablesAdapter } from "./downloadables-macos.mjs";

export function createDownloadablesAdapter(runtime) {
  return runtime.appleScript ? createMacDownloadablesAdapter(runtime) : createDOMDownloadablesAdapter(runtime);
}

export function downloadablesAction(value) {
  if (!["random", "download", "open", "both"].includes(value)) {
    throw new Error(`Invalid Downloadables action: ${value}. Use random|download|open|both.`);
  }
  return value;
}
