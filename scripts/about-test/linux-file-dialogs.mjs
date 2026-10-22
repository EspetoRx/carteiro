import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { waitFor } from "./shared.mjs";

const exec = promisify(execFile);
const accessibilityHelper = fileURLToPath(new URL("./linux-file-dialogs.py", import.meta.url));

export async function assertLinuxDialogTools(run = exec) {
  if (process.platform !== "linux") return;
  for (const tool of ["xdotool", "xprop"]) {
    try {
      await run(tool, [tool === "xdotool" ? "--version" : "-version"], { timeout: 5_000 });
    } catch (cause) {
      if (cause.code === "ENOENT") {
        throw new Error(`Linux native dialogs require ${tool}. On Ubuntu: sudo apt install xdotool x11-utils.`, { cause });
      }
      throw cause;
    }
  }
  try {
    await run("/usr/bin/python3", [accessibilityHelper, "check"], { timeout: 5_000 });
  } catch (cause) {
    throw new Error("Linux native dialogs require Python GTK accessibility. On Ubuntu: sudo apt install python3-gi gir1.2-atspi-2.0.", { cause });
  }
}

export function createLinuxFileDialogIO(runtime, run = exec, { acceptViaFocusedWindow = false } = {}) {
  async function command(tool, args) {
    return run(tool, args, { timeout: 5_000 });
  }
  return {
    async fileDialog(trigger, kind, file, { dismissMethod = "cancel" } = {}) {
      assert.ok(["open", "save", "directory"].includes(kind), `Unsupported Linux dialog kind: ${kind}`);
      if (file != null) {
        assert.ok(path.isAbsolute(file), `Linux dialog requires an absolute path: ${file}`);
        const info = await stat(kind === "save" ? path.dirname(file) : file);
        assert.equal(info.isDirectory(), kind !== "open", `Invalid ${kind} dialog path: ${file}`);
      }
      await assertLinuxDialogTools(run);
      const applicationPid = await runtime.command("POST", "/execute/async", {
        script: `const done = arguments[arguments.length - 1];
          window.__TAURI_INTERNALS__.invoke("get_process_id").then(done, error => done({ error: String(error) }));`,
        args: [],
      });
      assert.ok(Number.isSafeInteger(applicationPid) && applicationPid > 0,
        `Cannot identify Linux test application PID: ${JSON.stringify(applicationPid)}`);
      async function visibleWindows() {
        try {
          const { stdout } = await command("xdotool", ["search", "--onlyvisible", "--pid", String(applicationPid)]);
          return stdout.trim().split(/\s+/).filter(Boolean);
        } catch (cause) {
          if (cause.code === 1) return [];
          throw cause;
        }
      }
      async function dialogs() {
        const found = [];
        for (const candidate of await visibleWindows()) {
          const { stdout } = await command("xprop", ["-id", candidate, "_NET_WM_WINDOW_TYPE"]);
          if (stdout.includes("_NET_WM_WINDOW_TYPE_DIALOG")) found.push(candidate);
        }
        return found;
      }
      assert.deepEqual(await dialogs(), [], "A previous native dialog is still open in the test application.");
      await trigger();
      let dialog;
      await waitFor(async () => {
        const found = await dialogs();
        assert.ok(found.length <= 1, `Ambiguous Linux dialogs for PID ${applicationPid}: ${found.join(", ")}`);
        [dialog] = found;
        return !!dialog;
      }, `GTK ${kind} dialog owned by test PID ${applicationPid}; tests require GDK_BACKEND=x11 and GTK_USE_PORTAL=0`);
      async function interact(operation, args = [], { allowClosed = false } = {}) {
        // Reassert ownership before every native action, never match a global window title.
        const owned = (await dialogs()).includes(dialog);
        if (!owned && allowClosed) return false;
        assert.ok(owned, `Linux dialog ${dialog} is no longer owned by PID ${applicationPid}.`);
        if (operation === "accept-focused-window") {
          await command("xdotool", ["windowactivate", "--sync", dialog]);
          let focusError;
          try {
            const { stdout } = await command("xdotool", ["getwindowfocus"]);
            if (stdout.trim() !== dialog) {
              focusError = new Error(`Linux dialog ${dialog} did not receive keyboard focus.`);
            }
          } catch (cause) {
            focusError = cause;
          }
          if (focusError) {
            if (!(await dialogs()).includes(dialog)) return;
            try {
              await command("/usr/bin/python3", [
                accessibilityHelper, "accept", String(applicationPid), ...args,
              ]);
              return;
            } catch (fallbackError) {
              if (!(await dialogs()).includes(dialog)) return;
              throw new AggregateError([focusError, fallbackError],
                `Could not focus or activate the default action in Linux dialog ${dialog}.`);
            }
          }
          await command("xdotool", ["key", "--clearmodifiers", "Return"]);
          return;
        }
        if (operation === "close") {
          await command("xdotool", ["windowactivate", "--sync", dialog]);
          const { stdout } = await command("xdotool", ["getwindowfocus"]);
          if (stdout.trim() !== dialog) {
            throw new Error(`Linux dialog ${dialog} did not receive keyboard focus for close.`);
          }
          await command("xdotool", ["key", "--clearmodifiers", "Escape"]);
          return;
        }
        await command("/usr/bin/python3", [accessibilityHelper, operation, String(applicationPid), ...args]);
        return true;
      }
      try {
        if (file == null && dismissMethod === "close") {
          await interact("close");
          await delay(500);
          if ((await dialogs()).includes(dialog)) await interact("cancel");
        } else if (file == null) await interact("cancel");
        else {
          await interact("location");
          await interact("path", [file]);
          const acceptOperation = acceptViaFocusedWindow ? "accept-focused-window" : "accept";
          await interact(acceptOperation, [kind]);
          if (acceptViaFocusedWindow || kind === "directory") {
            await delay(250);
            if ((await dialogs()).includes(dialog)) {
              await interact(acceptOperation, [kind], { allowClosed: true });
            }
          }
        }
        await waitFor(async () => !(await visibleWindows()).includes(dialog), `GTK ${kind} dialog closed`);
        if (file && kind === "save") {
          await waitFor(async () => {
            try { return (await stat(file)).isFile(); }
            catch (error) { if (error.code === "ENOENT") return false; throw error; }
          }, `file saved at the exact selected Linux path ${file}`);
        }
      } catch (cause) {
        try {
          if ((await dialogs()).includes(dialog)) {
            await interact("cancel");
            await waitFor(async () => !(await visibleWindows()).includes(dialog), "Linux dialog dismissed after failure");
          }
        } catch (cleanupError) {
          throw new AggregateError([cause, cleanupError],
            `GTK ${kind} operation failed: ${cause.message}; dialog cleanup failed: ${cleanupError.message}`);
        }
        throw cause;
      }
      return true;
    },
  };
}
