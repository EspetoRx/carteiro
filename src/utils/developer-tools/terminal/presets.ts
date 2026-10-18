import type { ITerminalOptions } from "@xterm/xterm";
import type { GitLogLevel } from "../../../types/developer-tools/developerTools";

export const DEFAULT_TERMINAL_HEIGHT = 260;
export const MIN_TERMINAL_HEIGHT = 120;
export const TERMINAL_RESIZE_STEP = 20;
export const TERMINAL_HEIGHT_STORAGE_KEY = "carteiro:terminal-height";

export const TERMINAL_OPTIONS: ITerminalOptions = {
  convertEol: true,
  cursorBlink: true,
  fontFamily:
    'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
  fontSize: 12,
  scrollback: 5000,
};

export const GIT_LOG_LEVELS: readonly GitLogLevel[] = [
  "trace",
  "debug",
  "info",
  "warn",
  "error",
  "off",
];
