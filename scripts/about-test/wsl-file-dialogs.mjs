import { createLinuxFileDialogIO } from "./linux-file-dialogs.mjs";
import { isWsl } from "./platform.mjs";

export function createWslFileDialogIO(runtime, run) {
  return createLinuxFileDialogIO(runtime, run, { acceptViaFocusedWindow: true });
}

export function createLinuxDesktopFileDialogIO(runtime, run, platformOptions) {
  return isWsl(platformOptions) ? createWslFileDialogIO(runtime, run) : createLinuxFileDialogIO(runtime, run);
}
