import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { waitFor } from "../../about-test/shared.mjs";

const exec = promisify(execFile);
const quote = JSON.stringify;
const linuxDialogTools = ["xdotool", "xprop"];
export const jsonArgument = value => Buffer.from(JSON.stringify(value), "utf8").toString("base64");

export async function assertLinuxDialogTools() {
  if (process.platform !== "linux") return;
  for (const tool of linuxDialogTools) {
    try {
      await exec(tool, [tool === "xdotool" ? "--version" : "-version"], { timeout: 5_000 });
    } catch (cause) {
      if (cause.code === "ENOENT") {
        throw new Error(
          `Workspace native dialogs require ${tool}. On Ubuntu, install both with: sudo apt install xdotool x11-utils.`,
          { cause },
        );
      }
      throw cause;
    }
  }
}

function macFindMenu(variable, collection, names) {
  return `
    set ${variable} to missing value
    set menuEntries to ${collection}
    repeat with menuEntry in menuEntries
      if (name of menuEntry as text) is in {${names.map(quote).join(",")}} then
        set ${variable} to contents of menuEntry
        exit repeat
      end if
    end repeat
    if ${variable} is missing value then error ${quote(`Workspace native item not found: ${names.join(", ")}`)}
  `;
}
export async function workspaceLabels(key) {
  if (key === "native.next-workspace") key = "ws.next";
  if (key === "native.previous-workspace") key = "ws.previous";
  return Promise.all(["en", "pt-BR", "es", "fr", "ja", "zh-CN"].map(async locale => {
    const source = await readFile(new URL(`../../../src/i18n/locales/${locale}.ts`, import.meta.url), "utf8");
    const match = new RegExp(`"${key}"\\s*:\\s*("(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*')`).exec(source);
    assert.ok(match, `Missing localization ${locale}:${key}`);
    const literal = match[1];
    return literal.startsWith('"') ? JSON.parse(literal)
      : JSON.parse(`"${literal.slice(1, -1).replaceAll("\\'", "'").replace(/(?<!\\)"/g, '\\"')}"`);
  }));
}

export function createNativeMenuIO(runtime, menuKey = "native.menu-workspace") {
  const mac = !!runtime.appleScript;
  async function pid() {
    const result = await runtime.command("POST", "/execute/async", {
      script: `const done = arguments[arguments.length - 1];
        window.__TAURI_INTERNALS__.invoke("get_process_id").then(done, error => done({error: String(error)}));`, args: [],
    });
    assert.ok(Number.isSafeInteger(result), `Cannot identify test application PID: ${JSON.stringify(result)}`);
    return result;
  }
  async function windows(operation, args = []) {
    return exec("powershell.exe", ["-NoProfile", "-NonInteractive", "-File",
      fileURLToPath(new URL("./windows.ps1", import.meta.url)),
      "-ApplicationPid", String(await pid()), "-Operation", operation, ...args], { timeout: 20_000 });
  }
  async function macPanel() {
    return (await runtime.appleScript('return exists sheet 1 of front window')) === "true";
  }
  return {
    async dismissMenu(method, clickOutside) {
      const menus = await workspaceLabels(menuKey);
      if (!mac) {
        await windows("dismiss-menu");
        return;
      }
      const visible = async () => {
        return (await runtime.appleScript(`
          ${macFindMenu("workspaceMenu", "menu bar items of menu bar 1", menus)}
          return value of attribute "AXSelected" of workspaceMenu
        `)) === "true";
      };
      if (mac) await runtime.appleScript(`
        ${macFindMenu("workspaceMenu", "menu bar items of menu bar 1", menus)}
        click workspaceMenu
      `);
      await waitFor(visible, "native Workspace menu opened");
      if (method === "outside") await clickOutside();
      else await runtime.appleScript("key code 53");
      await waitFor(async () => !await visible(), `native Workspace menu closed via ${method}`);
    },
    async menuAction(action, workspaceName) {
      const key = action.endsWith("-any") ? action.replace("-any", "-menu") : action;
      const names = await workspaceLabels(`native.${key}`);
      const menus = await workspaceLabels(menuKey);
      if (mac) {
        await runtime.appleScript(`
          set frontmost to true
          ${macFindMenu("workspaceMenu", "menu bar items of menu bar 1", menus)}
          click workspaceMenu
          ${macFindMenu("targetItem", "menu items of menu 1 of workspaceMenu", names)}
          if not enabled of targetItem then error "Workspace native action is disabled"
          click targetItem
          ${workspaceName ? `click menu item ${quote(workspaceName)} of menu 1 of targetItem` : ""}
        `);
      } else {
        await windows("menu", [
          "-NamesJsonBase64", jsonArgument(names),
          "-MenusJsonBase64", jsonArgument(menus),
          ...(workspaceName ? ["-WorkspaceNameBase64", jsonArgument(workspaceName)] : []),
        ]);
      }
    },
    async checkMenu(expected) {
      const menus = await workspaceLabels(menuKey);
      const entries = await Promise.all(Object.entries(expected).map(async ([action, enabled]) => ({
        names: await workspaceLabels(`native.${action.endsWith("-any") ? action.replace("-any", "-menu") : action}`), enabled,
      })));
      if (mac) {
        await runtime.appleScript(`
          ${macFindMenu("workspaceMenu", "menu bar items of menu bar 1", menus)}
          click workspaceMenu
          ${entries.map(entry => `
            ${macFindMenu("targetItem", "menu items of menu 1 of workspaceMenu", entry.names)}
            if (enabled of targetItem) is not ${entry.enabled} then error ${quote(`Unexpected native Workspace menu availability: ${entry.names[0]} expected ${entry.enabled}`)}
          `).join("\n")}
          key code 53
        `);
      } else await windows("check-menu", [
        "-MenusJsonBase64", jsonArgument(menus), "-EntriesJsonBase64", jsonArgument(entries),
      ]);
    },
    async fileDialog(trigger, kind, file) {
      if (mac) {
        await trigger();
        await waitFor(macPanel, `native ${kind} panel`);
        if (!file) {
          await runtime.appleScript("key code 53");
        } else {
          await runtime.appleScript('keystroke "g" using {command down, shift down}');
          await waitFor(async () => (await runtime.appleScript("return exists sheet 1 of sheet 1 of front window")) === "true", "native Go to Folder");
          await runtime.appleScript(`
            set value of first text field of sheet 1 of sheet 1 of front window to ${quote(file)}
            key code 36
          `);
          await waitFor(async () => (await runtime.appleScript("return exists sheet 1 of sheet 1 of front window")) === "false", "native path accepted");
          await runtime.appleScript("key code 36");
        }
        await waitFor(async () => !await macPanel(), `native ${kind} panel closed`);
      } else if (process.platform === "win32") {
        await trigger();
        await windows("dialog", ["-Kind", kind, ...(file ? ["-Path", file] : [])]);
      } else {
        // GTK dialogs are outside WebDriver; X11 input is scoped to the active
        // test process's dialog, not to a window chosen by title.
        await assertLinuxDialogTools();
        const applicationPid = await pid();
        async function visibleWindows() {
          try {
            const { stdout } = await exec("xdotool", [
              "search", "--onlyvisible", "--pid", String(applicationPid),
            ], { timeout: 5_000 });
            return stdout.trim().split(/\s+/).filter(Boolean);
          } catch (cause) {
            if (cause.code === 1) return [];
            throw cause;
          }
        }
        await trigger();
        let dialog;
        await waitFor(async () => {
          for (const candidate of await visibleWindows()) {
            const role = await exec("xprop", ["-id", candidate, "_NET_WM_WINDOW_TYPE"], { timeout: 5_000 });
            if (role.stdout.includes("_NET_WM_WINDOW_TYPE_DIALOG")) {
              dialog = candidate;
              return true;
            }
          }
          return false;
        }, `GTK ${kind} dialog owned by test PID ${applicationPid}`);
        try {
          await exec("xdotool", ["windowactivate", "--sync", dialog]);
          if (!file) await exec("xdotool", ["key", "Escape"]);
          else {
            await exec("xdotool", ["key", "ctrl+l"]);
            await exec("xdotool", ["key", "ctrl+a"]);
            await exec("xdotool", ["type", "--clearmodifiers", "--", file]);
            await exec("xdotool", ["key", "Return"]);
            if (kind === "directory") {
              await delay(250);
              if ((await visibleWindows()).includes(dialog)) {
                await exec("xdotool", ["key", "Return"]);
                await delay(250);
              }
              if ((await visibleWindows()).includes(dialog)) {
                await exec("xdotool", ["key", "alt+s"]);
                await delay(250);
              }
              if ((await visibleWindows()).includes(dialog)) {
                const { stdout } = await exec("xdotool", ["getwindowgeometry", "--shell", dialog]);
                const width = Number(/^WIDTH=(\d+)$/m.exec(stdout)?.[1]);
                const height = Number(/^HEIGHT=(\d+)$/m.exec(stdout)?.[1]);
                assert.ok(width > 100 && height > 100, `Invalid GTK dialog geometry: ${stdout}`);
                await exec("xdotool", [
                  "mousemove", "--sync", "--window", dialog, String(width - 45), String(height - 24),
                ]);
                await exec("xdotool", ["click", "1"]);
              }
            }
          }
          await waitFor(async () => !(await visibleWindows()).includes(dialog), `GTK ${kind} dialog closed`);
        } catch (cause) {
          try {
            if ((await visibleWindows()).includes(dialog)) {
              await exec("xdotool", ["windowactivate", "--sync", dialog]);
              await exec("xdotool", ["key", "Escape", "Escape"]);
              await waitFor(async () => !(await visibleWindows()).includes(dialog), `GTK ${kind} dialog dismissed after failure`);
            }
          } catch (cleanupError) {
            throw new AggregateError(
              [cause, cleanupError],
              `GTK ${kind} dialog operation failed and the dialog could not be dismissed.`,
            );
          }
          throw cause;
        }
      }
      return true;
    },
  };
}

export const createNativeWorkspaceIO = createNativeMenuIO;
