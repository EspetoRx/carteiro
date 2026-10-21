import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { waitFor } from "../../about-test/shared.mjs";
import { waitForAccessibility } from "../../about-test/macos.mjs";
import { createMacWorkspaceAdapter } from "../../workspaces-test/platforms/macos.mjs";
import { createNativeMenuIO } from "../../workspaces-test/platforms/native.mjs";
import { createMacSettingsAdapter } from "../../settings-test/macos.mjs";
import { bindings, environmentActions } from "../options.mjs";

const headerRoot = '(first group of (UI element 1 of scroll area 1 of group 1 of group 1 of front window) whose subrole is "AXLandmarkBanner")';

export function createMacEnvironmentAdapter(runtime) {
  const common = createMacWorkspaceAdapter(runtime);
  // Keep header lookups independent of the number of open tabs and variable rows.
  const headerControls = createMacSettingsAdapter(runtime, headerRoot);
  const controlsFor = id => /^environment-(?:action-|choice-|menu-trigger$|selector-trigger$)/.test(id)
    ? headerControls : common;
  const native = createNativeMenuIO(runtime, "native.menu-environments");
  const adapter = {
    ...common, native,
    click: id => controlsFor(id).click(id),
    async read(id) {
      let result;
      await waitForAccessibility(async () => {
        result = await controlsFor(id).read(id);
        return true;
      }, `Environment control #${id} accessibility snapshot`);
      return result;
    },
    async header() {
      if (!(await adapter.read("environment-action-new-environment")).exists) await headerControls.click("environment-menu-trigger");
      await waitForAccessibility(async () => (await headerControls.read("environment-action-new-environment")).exists, "Environment AppHeader menu");
    },
    async dismiss(method) {
      if (method === "escape") await common.key("Escape");
      else if ((await adapter.read("environment-action-new-environment")).exists) {
        let target;
        await waitForAccessibility(async () => {
          target = await runtime.findAccessibilityElement({
            roles: ["AXButton", "AXCheckBox"], identifier: "environment-sidebar-trigger",
          });
          return target?.enabled && target.width > 0 && target.height > 0;
        }, "Environment sidebar outside-click target");
        await runtime.clickPointer(target.x + target.width / 2, target.y + target.height / 2);
      } else {
        const rect = await runtime.windowRect();
        await runtime.clickPointer(rect.x + rect.width - 30, rect.y + 100);
      }
      await waitForAccessibility(async () => !(await headerControls.read("environment-action-new-environment")).exists, "Environment menu dismissed");
    },
    async menuStates() {
      await adapter.header();
      const result = {};
      for (const action of environmentActions) result[action] = await adapter.read(`environment-action-${action}`);
      return result;
    },
    async snapshot() {
      await headerControls.click("environment-selector-trigger");
      let text;
      try {
        await waitForAccessibility(async () => {
          text = await runtime.appleScript(`
            set resultText to ""
            set candidates to entire contents of ${headerRoot}
            repeat with candidate in candidates
              if exists attribute "AXDOMIdentifier" of candidate then
                set identifier to value of attribute "AXDOMIdentifier" of candidate
                if class of identifier is text and identifier starts with "environment-choice-" then
                  set resultText to resultText & identifier & (character id 31) & (name of candidate as text) & (character id 31) & (value of candidate as text) & (character id 30)
                end if
              end if
            end repeat
            return resultText
          `);
          return text.length > 0;
        }, "Environment selector choices in AppHeader");
      } finally {
        await common.key("Escape");
      }
      const entries = text.split("\u001e").filter(Boolean).map(row => {
        const [identifier, name, selected] = row.split("\u001f");
        return { id: identifier.slice("environment-choice-".length), name, selected: ["1", "true"].includes(selected) };
      });
      const active = entries.find(item => item.selected);
      assert.ok(active && entries.some(item => item.id === "none"), "Environment selector exposes selection and No Environment");
      return { environments: entries.filter(item => item.id !== "none").map(({ id, name }) => ({ id, name })),
        activeId: active.id === "none" ? "" : active.id, label: active.name };
    },
    async act(action, route, environment) {
      if (route === "shortcut") {
        const binding = bindings[action].replace("mod", "Meta").replace("alt", "Alt").replace("shift", "Shift");
        if (binding.endsWith("Backspace")) {
          await runtime.appleScript("key code 51 using {command down, option down}");
        } else await common.key(binding);
      } else if (route === "native") await native.menuAction(action, environment?.name);
      else {
        await adapter.header();
        await headerControls.click(`environment-action-${action}`);
        if (environment) await headerControls.click(`environment-${action.startsWith("export") ? "export" : "delete"}-${environment.id}`);
      }
    },
    async select(id) {
      await headerControls.click("environment-selector-trigger");
      await headerControls.click(id ? `environment-choice-${id}` : "environment-choice-none");
    },
    async chooseTarget(index) {
      await common.click("environment-target");
      await common.key("Home");
      for (let i = 0; i < index; i++) await common.key("ArrowDown");
      await common.key("Enter");
      await waitForAccessibility(async () => (await adapter.read("environment-target")).exists,
        "Environment variable target after selection");
    },
    async variables() {
      if (!(await adapter.snapshot()).activeId) return [];
      // WebKit AX can repeat the first variable's fields for newly added rows.
      // Verify actual persisted values through a real .cenv export instead.
      const directory = await mkdtemp(path.join(tmpdir(), "carteiro-environment-read-"));
      const output = path.join(directory, "environment.cenv");
      try {
        await native.fileDialog(() => adapter.act("export-active-environment", "header"), "save", output);
        let text;
        await waitFor(async () => {
          try { text = await readFile(output, "utf8"); return text.length > 0; }
          catch (error) { if (error.code === "ENOENT") return false; throw error; }
        }, "native variable-verification export completed");
        const environment = JSON.parse(text);
        assert.ok(Array.isArray(environment.variables), "Native variable export contains an array");
        return environment.variables;
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    },
    error: id => adapter.read(id),
    async responsive(width, environments) {
      await runtime.setWindowRect({ ...await runtime.windowRect(), width, height: 850 });
      await adapter.header();
      const rect = await runtime.findAccessibilityElement({ roles: ["AXButton"], identifier: "environment-action-new-environment" });
      const window = await runtime.windowRect();
      assert.ok(rect && rect.x >= window.x && rect.x + rect.width <= window.x + window.width + 1,
        `Environment menu fits width ${width}: ${JSON.stringify(rect)}`);
      await adapter.dismiss("escape");
      assert.deepEqual((await adapter.snapshot()).environments, environments, "Full environment names remain accessible");
    },
  };
  return adapter;
}
