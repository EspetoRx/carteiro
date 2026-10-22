import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { waitFor } from "../../about-test/shared.mjs";
import { createMacFileDialogs } from "../../about-test/macos-file-dialogs.mjs";
import { createLinuxDesktopFileDialogIO } from "../../about-test/wsl-file-dialogs.mjs";
export { assertLinuxDialogTools } from "../../about-test/linux-file-dialogs.mjs";

const exec = promisify(execFile);
const quote = JSON.stringify;
export const jsonArgument = value => Buffer.from(JSON.stringify(value), "utf8").toString("base64");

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

export function createNativeMenuIO(
  runtime,
  menuKey = "native.menu-workspace",
  actionLabelKeys = {},
) {
  const mac = !!runtime.appleScript;
  const macDialogs = mac ? createMacFileDialogs(runtime) : undefined;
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
      const key = actionLabelKeys[action] ??
        (action.endsWith("-any") ? action.replace("-any", "-menu") : action);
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
        names: await workspaceLabels(`native.${actionLabelKeys[action] ??
          (action.endsWith("-any") ? action.replace("-any", "-menu") : action)}`), enabled,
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
    async fileDialog(trigger, kind, file, options = {}) {
      if (mac) {
        return macDialogs.fileDialog(trigger, kind, file, options);
      } else if (process.platform === "win32") {
        await trigger();
        await windows("dialog", [
          "-Kind", kind,
          ...(file ? ["-Path", file] : []),
          ...(options.dismissMethod ? ["-DismissMethod", options.dismissMethod] : []),
        ]);
      } else return createLinuxDesktopFileDialogIO(runtime).fileDialog(trigger, kind, file, options);
      return true;
    },
  };
}

export const createNativeWorkspaceIO = createNativeMenuIO;
