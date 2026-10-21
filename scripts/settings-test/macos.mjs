import assert from "node:assert/strict";
import { waitForAccessibility } from "../about-test/macos.mjs";

const quote = JSON.stringify;

export function createMacSettingsAdapter(runtime, searchRoot = "front window") {
  const { appleScript } = runtime;
  function find(id) {
    return `
      set targetElement to missing value
      set candidates to entire contents of ${searchRoot}
      repeat with candidate in candidates
        try
          if value of attribute "AXDOMIdentifier" of candidate is ${quote(id)} then
            set targetElement to contents of candidate
            exit repeat
          end if
        on error errorText number errorNumber
          if errorNumber is not -25205 and errorNumber is not -1728 and errorNumber is not -1719 then error errorText number errorNumber
        end try
      end repeat
    `;
  }
  const adapter = {
    desktop: true,
    methods: ["header", "native"],
    async read(id) {
      const output = await appleScript(`${find(id)}
        if targetElement is missing value then return "missing"
        set textValue to ""
        set fieldValue to ""
        set classValue to ""
        set selectedValue to "false"
        set enabledValue to enabled of targetElement as text
        try
          set classValue to value of attribute "AXDOMClassList" of targetElement as text
        end try
        try
          set textValue to name of targetElement as text
          if textValue is "missing value" then set textValue to ""
        end try
        try
          set fieldValue to value of targetElement as text
          if fieldValue is "missing value" then set fieldValue to ""
          if fieldValue is "1" or fieldValue is "true" then set selectedValue to "true"
        end try
        ${id.endsWith("-error") ? `
        set textValue to ""
        set descendants to entire contents of targetElement
        repeat with childElement in descendants
          if role of childElement is "AXStaticText" then set textValue to textValue & (value of childElement as text)
        end repeat
        ` : ""}
        return textValue & (character id 31) & fieldValue & (character id 31) & selectedValue & (character id 31) & enabledValue & (character id 31) & classValue
      `);
      if (output === "missing") return { exists: false };
      const [text, value, selected, enabled, classValue = ""] = output.split("\u001f");
      const pressed = selected === "true" || classValue.split(/[\s,]+/).includes("selected");
      return { exists: true, text: text || value, value, pressed, checked: pressed, disabled: enabled === "false" };
    },
    async click(id) {
      await waitForAccessibility(async () => (await appleScript(`${find(id)}
        if targetElement is missing value then return "missing"
        set frontmost to true
        perform action "AXPress" of targetElement
        return "clicked"
      `)) === "clicked", `Settings control #${id} to be clickable`);
    },
    async fill(id, value) {
      await appleScript(`${find(id)}
        if targetElement is missing value then error ${quote(`Settings field #${id} not found`)}
        set frontmost to true
        set focused of targetElement to true
        keystroke "a" using {command down}
        key code 51
        keystroke ${quote(String(value))}
        key code 48
      `);
    },
    async key(key) {
      const parts = key.split("+");
      const last = parts.pop();
      const codes = { Tab: 48, Escape: 53, Enter: 36, Home: 115, ArrowDown: 125 };
      const modifiers = parts.map(part => ({ Control: "control down", Meta: "command down", Shift: "shift down", Alt: "option down" })[part]);
      assert.ok(modifiers.every(Boolean), `Unsupported key: ${key}`);
      await appleScript(`set frontmost to true
        ${codes[last] ? `key code ${codes[last]}` : `keystroke ${quote(last)}`}${modifiers.length ? ` using {${modifiers.join(", ")}}` : ""}`);
    },
    async select(id, index) {
      await adapter.click(id);
      await adapter.key("Home");
      for (let i = 0; i < index; i++) await adapter.key("ArrowDown");
      await adapter.key("Enter");
    },
    async open(method) {
      if (method === "native") {
        await appleScript(`
          set frontmost to true
          set appMenu to menu bar item 2 of menu bar 1
          click appMenu
          repeat with entry in (menu items of menu 1 of appMenu)
            if name of entry is in {"Settings", "Configurações", "Paramètres", "Configuración", "設定", "设置"} then
              click entry
              return "clicked"
            end if
          end repeat
          error "Native Settings menu item not found."
        `);
      } else {
        await runtime.click("menu");
        await adapter.click("settings-open-header");
      }
      await waitForAccessibility(async () => (await adapter.read("settings-tab-general")).exists, `Settings via ${method}`);
    },
    async chooseFile(id, file) {
      await adapter.click(id);
      await waitForAccessibility(async () => (await appleScript('return exists sheet 1 of front window')) === "true", "certificate Open dialog");
      if (!file) {
        await adapter.key("Escape");
        await waitForAccessibility(async () => (await appleScript('return exists sheet 1 of front window')) === "false", "certificate dialog cancelled");
        return;
      }
      await appleScript('keystroke "g" using {command down, shift down}');
      await waitForAccessibility(async () => (await appleScript('return exists sheet 1 of sheet 1 of front window')) === "true", "certificate Go to Folder");
      await appleScript(`
        set focused of first text field of sheet 1 of sheet 1 of front window to true
        set value of first text field of sheet 1 of sheet 1 of front window to ${quote(file)}
        key code 36
      `);
      await waitForAccessibility(async () => (await appleScript('return exists sheet 1 of sheet 1 of front window')) === "false", "certificate path selected");
      await adapter.key("Enter");
      await waitForAccessibility(async () => (await appleScript('return exists sheet 1 of front window')) === "false", "certificate dialog closed");
    },
  };
  return adapter;
}
