import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { waitFor } from "../../about-test/shared.mjs";

const exec = promisify(execFile);
const quote = JSON.stringify;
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
    const match = new RegExp(`"${key}"\\s*:\\s*("(?:[^"\\\\]|\\\\.)*")`).exec(source);
    assert.ok(match, `Missing localization ${locale}:${key}`);
    return JSON.parse(match[1]);
  }));
}

export function createNativeWorkspaceIO(runtime) {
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
      const menus = await workspaceLabels("native.menu-workspace");
      const visible = async () => {
        if (!mac) return (await windows("menu-visible", ["-MenusJson", JSON.stringify(menus)])).stdout.trim() === "true";
        return (await runtime.appleScript(`
          ${macFindMenu("workspaceMenu", "menu bar items of menu bar 1", menus)}
          return value of attribute "AXSelected" of workspaceMenu
        `)) === "true";
      };
      if (mac) await runtime.appleScript(`
        ${macFindMenu("workspaceMenu", "menu bar items of menu bar 1", menus)}
        click workspaceMenu
      `);
      else await windows("open-menu", ["-MenusJson", JSON.stringify(menus)]);
      await waitFor(visible, "native Workspace menu opened");
      if (method === "outside") await clickOutside();
      else if (mac) await runtime.appleScript("key code 53");
      else await windows("dismiss-menu");
      await waitFor(async () => !await visible(), `native Workspace menu closed via ${method}`);
    },
    async menuAction(action, workspaceName) {
      const key = action.endsWith("-any") ? action.replace("-any", "-menu") : action;
      const names = await workspaceLabels(`native.${key}`);
      const menus = await workspaceLabels("native.menu-workspace");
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
        await windows("menu", ["-NamesJson", JSON.stringify(names), "-MenusJson", JSON.stringify(menus),
          ...(workspaceName ? ["-WorkspaceName", workspaceName] : [])]);
      }
    },
    async checkMenu(expected) {
      const menus = await workspaceLabels("native.menu-workspace");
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
      } else await windows("check-menu", ["-MenusJson", JSON.stringify(menus), "-EntriesJson", JSON.stringify(entries)]);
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
        const applicationPid = await pid();
        for (const tool of ["xdotool", "xprop"]) {
          try { await exec(tool, [tool === "xdotool" ? "--version" : "-version"], { timeout: 5_000 }); }
          catch (cause) {
            if (cause.code === "ENOENT") throw new Error(`Workspace native dialogs require ${tool} in the X11 session.`, { cause });
            throw cause;
          }
        }
        await trigger();
        let dialog;
        await waitFor(async () => {
          const { stdout } = await exec("xdotool", ["getwindowfocus"], { timeout: 5_000 });
          const candidate = stdout.trim();
          const result = await exec("xdotool", ["getwindowpid", candidate], { timeout: 5_000 });
          if (Number(result.stdout.trim()) !== applicationPid) return false;
          const role = await exec("xprop", ["-id", candidate, "_NET_WM_WINDOW_TYPE"], { timeout: 5_000 });
          if (!role.stdout.includes("_NET_WM_WINDOW_TYPE_DIALOG")) return false;
          dialog = candidate;
          return true;
        }, `GTK ${kind} dialog owned by test PID ${applicationPid}`);
        if (!file) await exec("xdotool", ["key", "--window", dialog, "Escape"]);
        else {
          await exec("xdotool", ["key", "--window", dialog, "ctrl+l"]);
          await exec("xdotool", ["type", "--window", dialog, "--clearmodifiers", "--", file]);
          await exec("xdotool", ["key", "--window", dialog, "Return"]);
          if (kind === "directory") await exec("xdotool", ["key", "--window", dialog, "alt+o"]);
        }
        await waitFor(async () => {
          const { stdout } = await exec("xdotool", ["getwindowfocus"], { timeout: 5_000 });
          return stdout.trim() !== dialog;
        }, `GTK ${kind} dialog closed`);
      }
      return true;
    },
  };
}
