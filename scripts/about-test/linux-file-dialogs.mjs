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
    async fileDialog(trigger, kind, file) {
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
      async function interact(operation, ...args) {
        // Reassert ownership before every native action, never match a global window title.
        assert.ok((await dialogs()).includes(dialog), `Linux dialog ${dialog} is no longer owned by PID ${applicationPid}.`);
        if (operation === "accept-focused-window") {
          await command("xdotool", ["windowactivate", "--sync", dialog]);
          const { stdout } = await command("xdotool", ["getwindowfocus"]);
          assert.equal(stdout.trim(), dialog, `Linux dialog ${dialog} did not receive keyboard focus.`);
          await command("xdotool", ["key", "--clearmodifiers", "Return"]);
          return;
        }
        await command("/usr/bin/python3", [accessibilityHelper, operation, String(applicationPid), ...args]);
      }
      try {
        if (file == null) await interact("cancel");
        else {
          await interact("location");
          await interact("path", file);
          await interact(acceptViaFocusedWindow ? "accept-focused-window" : "accept", kind);
          if (acceptViaFocusedWindow || kind === "directory") {
            await delay(250);
            if ((await visibleWindows()).includes(dialog)) {
              await interact(acceptViaFocusedWindow ? "accept-focused-window" : "accept", kind);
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
          if ((await visibleWindows()).includes(dialog)) {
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
