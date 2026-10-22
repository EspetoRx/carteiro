import assert from "node:assert/strict";
import { stat } from "node:fs/promises";
import path from "node:path";
import { waitForAccessibility } from "./macos.mjs";

const quote = JSON.stringify;
// Do not traverse file-browser rows: expanded Open panels can expose the whole directory.
const panelControls = `
  set panelElements to {}
  set pendingContainers to {sheet 1 of dialogWindow}
  repeat while (count pendingContainers) > 0
    set panelContainer to item 1 of pendingContainers
    set pendingContainers to rest of pendingContainers
    set children to UI elements of panelContainer
    repeat with childElement in children
      set end of panelElements to contents of childElement
      if role of childElement is in {"AXGroup", "AXSplitGroup", "AXToolbar"} then
        set end of pendingContainers to contents of childElement
      end if
    end repeat
  end repeat
`;
const filenameField = `
  set filenameField to missing value
  ${panelControls}
  repeat with panelElement in panelElements
    if role of panelElement is "AXTextField" then
      set filenameField to contents of panelElement
      exit repeat
    end if
  end repeat
  if filenameField is missing value then error "Native Save filename field not found."
`;

export function createMacFileDialogs(runtime) {
  // Autocomplete windows may become frontmost while the panel stays on the main window.
  const appleScript = script => runtime.appleScript(`
    set dialogWindow to first window whose subrole is "AXStandardWindow"
    ${script}
  `);
  const visible = async () => (await appleScript("return exists sheet 1 of dialogWindow")) === "true";
  const wait = (check, description) => waitForAccessibility(check, `native ${description}`);

  async function restoreWindow() {
    await wait(async () => (await runtime.appleScript(`
      set frontmost to true
      if subrole of front window is "AXStandardWindow" then return "ready"
      key code 48
      return "waiting"
    `)) === "ready", "application window focus after file panel");
  }

  async function dismiss(method = "escape") {
    await wait(async () => {
      if (!await visible()) return true;
      if (method === "cancel") {
        await appleScript(`
          set frontmost to true
          ${panelControls}
          repeat with panelElement in panelElements
            if role of panelElement is "AXButton" and name of panelElement is in {"Cancel", "Cancelar", "Annuler", "Abbrechen", "キャンセル", "取消"} then
              perform action "AXPress" of panelElement
              return "cancelled"
            end if
          end repeat
          error "Native file panel Cancel button not found."
        `);
      } else {
        await appleScript("set frontmost to true\nkey code 53");
      }
      return false;
    }, "file panel dismissal");
    await restoreWindow();
  }

  async function navigate(destination) {
    await appleScript('set frontmost to true\nkeystroke "g" using {command down, shift down}');
    await wait(async () => (await appleScript(
      "return exists sheet 1 of sheet 1 of dialogWindow",
    )) === "true", "Go to Folder panel");
    await appleScript(`
      set pathField to first text field of sheet 1 of sheet 1 of dialogWindow
      set focused of pathField to true
      set value of pathField to ${quote(destination)}
      if (value of pathField as text) is not ${quote(destination)} then error "Native path entry differs."
    `);
    await appleScript("key code 36");
    await wait(async () => (await appleScript(
      "return exists sheet 1 of sheet 1 of dialogWindow",
    )) === "false", "Go to Folder confirmation");
  }

  async function fileDialog(trigger, kind, file, {
    suggestedName,
    cancel = false,
    dismissMethod = "escape",
  } = {}) {
    assert.ok(["open", "save", "directory"].includes(kind), `Unsupported macOS file dialog: ${kind}`);
    assert.ok(file == null || (typeof file === "string" && path.isAbsolute(file)), "Native dialog paths must be absolute.");
    assert.ok(suggestedName === undefined || (kind === "save" && typeof suggestedName === "string"),
      "Suggested filenames are only supported for Save panels.");
    if (file != null) {
      const target = await stat(kind === "save" ? path.dirname(file) : file);
      assert.ok(kind === "open" ? target.isFile() : target.isDirectory(), `Invalid native ${kind} destination: ${file}`);
    }

    try {
      await trigger();
      await wait(visible, `${kind} panel`);
      if (suggestedName !== undefined) {
        await wait(async () => (await appleScript(`
          ${filenameField}
          return (value of filenameField as text) is ${quote(suggestedName)}
        `)) === "true", `Save panel suggesting ${suggestedName}`);
      }
      if (file == null) {
        await dismiss(dismissMethod);
        return true;
      }

      await navigate(kind === "save" ? path.dirname(file) : file);
      if (kind === "save" || kind === "directory") {
        const directory = kind === "save" ? path.dirname(file) : file;
        await wait(async () => (await appleScript(`
          ${panelControls}
          repeat with panelElement in panelElements
            if role of panelElement is "AXPopUpButton" then
              if (value of panelElement as text) is ${quote(path.basename(directory) || "/")} then return "true"
            end if
          end repeat
          return "false"
        `)) === "true", `verified ${kind} directory ${directory}`);
      }
      if (kind === "save") {
        await appleScript(`
          ${filenameField}
          set focused of filenameField to true
          set value of filenameField to ${quote(path.basename(file))}
          if (value of filenameField as text) is not ${quote(path.basename(file))} then error "Native Save filename differs."
        `);
        await appleScript("key code 48");
      }
      if (cancel) {
        await dismiss(dismissMethod);
      } else {
        await appleScript('set frontmost to true\nperform action "AXRaise" of dialogWindow\nkey code 36');
        await wait(async () => !await visible(), `${kind} panel confirmation`);
        await restoreWindow();
      }
      return true;
    } catch (cause) {
      try {
        await dismiss(dismissMethod);
      } catch (cleanupError) {
        throw new AggregateError([cause, cleanupError],
          `Native macOS ${kind} dialog failed and could not be dismissed.`);
      }
      throw cause;
    }
  }

  return { fileDialog };
}
