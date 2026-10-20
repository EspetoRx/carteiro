import assert from "node:assert/strict";
import { createMacSettingsAdapter } from "../../settings-test/macos.mjs";
import { waitForAccessibility } from "../../about-test/macos.mjs";
import { workspaceActions, bindings } from "../options.mjs";
import { createNativeWorkspaceIO } from "./native.mjs";

const quote = JSON.stringify;
export function createMacWorkspaceAdapter(runtime) {
  const controls = createMacSettingsAdapter(runtime);
  const native = createNativeWorkspaceIO(runtime);
  const findClass = className => `
    set targetElement to missing value
    set candidates to entire contents of front window
    repeat with candidate in candidates
      try
        if exists attribute "AXDOMClassList" of candidate then
          set classValue to value of attribute "AXDOMClassList" of candidate
          if classValue is not missing value and (classValue as text) contains ${quote(className)} then
            set targetElement to contents of candidate
            exit repeat
          end if
        end if
      on error errorText number errorNumber
        if errorNumber is not -25205 and errorNumber is not -1728 then error errorText number errorNumber
      end try
    end repeat
  `;
  const adapter = {
    ...controls, desktop: true, hasNativeMenu: true, native,
    async fill(id, value) {
      if (/^[\x00-\x7f]*$/.test(value)) return controls.fill(id, value);
      await controls.click(id);
      await runtime.appleScript(`
        set targetField to missing value
        set candidates to entire contents of front window
        repeat with candidate in candidates
          if exists attribute "AXDOMIdentifier" of candidate then
            if value of attribute "AXDOMIdentifier" of candidate is ${quote(id)} then
              set targetField to contents of candidate
              exit repeat
            end if
          end if
        end repeat
        if targetField is missing value then error ${quote(`Text field not found: ${id}`)}
        set focused of targetField to true
        set value of targetField to ${quote(value)}
        key code 124 using {command down}
        keystroke " "
        key code 51
        key code 48
      `);
    },
    async header() {
      if (!(await controls.read("workspace-action-new-workspace")).exists) await controls.click("workspace-menu-trigger");
      await waitForAccessibility(async () => (await controls.read("workspace-action-new-workspace")).exists, "Workspace header menu");
    },
    async dismiss(method) {
      if (method === "escape") await controls.key("Escape");
      else {
        const rect = await runtime.windowRect();
        await runtime.clickPointer(rect.x + 8, rect.y + 150);
      }
      await waitForAccessibility(async () => !(await controls.read("workspace-action-new-workspace")).exists, `Workspace menu dismissal via ${method}`);
    },
    async menuStates() {
      await adapter.header();
      const states = {};
      for (const action of workspaceActions) states[action] = await controls.read(`workspace-action-${action}`);
      return states;
    },
    async snapshot() {
      if (!(await controls.read("workspace-choice-none")).exists) await controls.click("workspace-selector-trigger");
      const output = await runtime.appleScript(`
        set resultText to ""
        set candidates to entire contents of front window
        repeat with candidate in candidates
          try
            if exists attribute "AXDOMIdentifier" of candidate then
              set identifier to value of attribute "AXDOMIdentifier" of candidate
              if class of identifier is text and identifier starts with "workspace-choice-" then
                set selectedValue to value of candidate as text
                set resultText to resultText & identifier & (character id 31) & (name of candidate as text) & (character id 31) & selectedValue & (character id 30)
              end if
            end if
          on error errorText number errorNumber
            if errorNumber is not -25205 and errorNumber is not -1728 then error errorText number errorNumber
          end try
        end repeat
        return resultText
      `);
      await controls.key("Escape");
      const entries = output.split("\u001e").filter(Boolean).map(line => {
        const [id, name, value] = line.split("\u001f");
        return { id: id.slice("workspace-choice-".length), name, selected: value === "1" || value === "true" };
      });
      assert.ok(entries.some(item => item.id === "none"), "No Workspace choice is exposed in AX");
      const selected = entries.find(item => item.selected);
      assert.ok(selected, "Workspace selector exposes the actual active state");
      return { workspaces: entries.filter(item => item.id !== "none"), activeId: selected.id === "none" ? "" : selected.id, label: selected.name };
    },
    async act(action, route = "header", id) {
      if (route === "shortcut") {
        assert.ok(bindings[action], `${action} has a keyboard binding`);
        await controls.key(bindings[action].replace("mod", "Meta").replace("shift", "Shift"));
      } else if (route === "native") {
        await native.menuAction(action, id);
      } else {
        await adapter.header();
        await controls.click(`workspace-action-${action}`);
        if (id) await controls.click(`workspace-${action.startsWith("export") ? "export" : "delete"}-${id}`);
      }
    },
    async select(id) {
      await controls.click("workspace-selector-trigger");
      await controls.click(id ? `workspace-choice-${id}` : "workspace-choice-none");
    },
    async modal(kind, present = true) {
      await waitForAccessibility(async () => (await runtime.appleScript(`${findClass(kind)}
        return targetElement is not missing value
      `)) === String(present), `${kind} ${present ? "opened" : "closed"}`);
    },
    async modalButton(kind, button) {
      const className = button === "close" ? "base-modal-close" : button === "cancel" ? "save-choice-secondary" : "save-choice-primary";
      await runtime.appleScript(`${findClass(kind)}
        if targetElement is missing value then error "Workspace test modal not found"
        set candidates to entire contents of targetElement
        repeat with candidate in candidates
          try
            if exists attribute "AXDOMClassList" of candidate then
              set classValue to value of attribute "AXDOMClassList" of candidate
              if classValue is not missing value and (classValue as text) contains ${quote(className)} then
                perform action "AXPress" of candidate
                return "clicked"
              end if
            end if
          on error errorText number errorNumber
            if errorNumber is not -25205 and errorNumber is not -1728 then error errorText number errorNumber
          end try
        end repeat
        error "Workspace modal action not found"
      `);
    },
    async duplicateError() {
      const result = await runtime.appleScript(`${findClass("workspace-create-error")}
        if targetElement is missing value then return ""
        return name of targetElement as text
      `);
      return { text: result, disabled: (await controls.read("workspace-create-confirm")).disabled };
    },
    async modalText(kind) {
      return runtime.appleScript(`${findClass(kind)}
        if targetElement is missing value then error "Workspace modal not found"
        set resultText to ""
        set candidates to entire contents of targetElement
        repeat with candidate in candidates
          if role of candidate is "AXStaticText" then set resultText to resultText & (name of candidate as text) & linefeed
        end repeat
        return resultText
      `);
    },
    importFile: (trigger, file) => native.fileDialog(trigger, "open", file),
    exportFile: (trigger, file) => native.fileDialog(trigger, "save", file),
    async autoSavePrompt() {
      await runtime.appleScript(`${findClass("create-actions")}
        if targetElement is missing value then return "absent"
        set candidates to entire contents of targetElement
        repeat with candidate in candidates
          set classValue to value of attribute "AXDOMClassList" of candidate as text
          if classValue contains "save-choice-secondary" then
            perform action "AXPress" of candidate
            return "clicked"
          end if
        end repeat
      `);
    },
    async responsive(width, workspaces) {
      await runtime.setWindowRect({ ...await runtime.windowRect(), width, height: 850 });
      await adapter.header();
      const target = await runtime.findAccessibilityElement({
        roles: ["AXButton"], identifier: "workspace-action-new-workspace",
      });
      assert.ok(target, "Workspace menu remains accessible after resizing");
      const window = await runtime.windowRect();
      assert.ok(target.x >= window.x && target.x + target.width <= window.x + window.width + 1,
        `Workspace action stays inside the resized window: ${JSON.stringify(target)}`);
      await adapter.dismiss("escape");
      if (workspaces) {
        assert.deepEqual((await adapter.snapshot()).workspaces.map(item => item.name), workspaces.map(item => item.name),
          "Full workspace names remain accessible at each window width");
      }
    },
  };
  return adapter;
}
