import assert from "node:assert/strict";
import { waitFor } from "../../about-test/shared.mjs";
import { waitForAccessibility } from "../../about-test/macos.mjs";
import { clickWebDriverSelector } from "../../about-test/webdriver-interactions.mjs";
import { createDOMSettingsAdapter } from "../../settings-test/dom.mjs";
import { createMacSettingsAdapter } from "../../settings-test/macos.mjs";
import { chooseFlowRoute } from "../options.mjs";
import { createNativeFlowIO } from "./native.mjs";

const nativeLabelKeys = {
  "new-flow": "flow.new",
  "import-flow": "flow.import",
  "export-flow": "flow.export",
  "delete-flow": "flow.delete",
};
const shortcutBindings = {
  "new-flow": "mod+alt+f",
  "import-flow": "mod+alt+shift+i",
};

export function createFlowAdapter(runtime) {
  const { page, command } = runtime;
  const desktop = !page;
  const hasNativeMenu = desktop && ["darwin", "win32"].includes(process.platform);
  const controls = runtime.appleScript
    ? createMacSettingsAdapter(runtime)
    : createDOMSettingsAdapter(runtime);
  const native = desktop ? createNativeFlowIO(runtime) : undefined;

  async function execute(fn, arg) {
    if (page) return page.evaluate(fn, arg);
    return command("POST", "/execute/sync", {
      script: `return (${fn.toString()})(...arguments);`,
      args: [arg],
    });
  }

  async function click(selector) {
    if (page) return page.locator(selector).click();
    if (runtime.appleScript) {
      const id = selector.startsWith("#") ? selector.slice(1) : selector;
      return controls.click(id);
    }
    return clickWebDriverSelector(command, selector);
  }

  async function press(binding) {
    const keyParts = binding.split("+").map(part => {
      if (part === "mod") return process.platform === "darwin" ? "Meta" : "Control";
      if (part === "alt") return "Alt";
      if (part === "shift") return "Shift";
      return part;
    });
    if (page) return page.keyboard.press(keyParts.join("+"));
    return controls.key(keyParts.join("+"));
  }

  async function openHeader() {
    const actionId = "flow-action-new-flow";
    if ((await controls.read(actionId)).exists) return;
    if (!desktop || process.platform !== "linux") {
      await click("#flows-menu-trigger");
      await waitFor(async () => (await controls.read(actionId)).exists,
        "AppHeader Flows menu to open");
      return;
    }

    let clicks = 0;
    try {
      await waitFor(async () => {
        if ((await controls.read(actionId)).exists) return true;
        const expanded = await execute(() =>
          document.getElementById("flows-menu-trigger")?.getAttribute("aria-expanded") === "true");
        if (!expanded) {
          await click("#flows-menu-trigger");
          clicks++;
        }
        return (await controls.read(actionId)).exists;
      }, "AppHeader Flows menu to open", 15_000, 500);
    } catch (cause) {
      const expanded = await execute(() =>
        document.getElementById("flows-menu-trigger")?.getAttribute("aria-expanded") ?? "missing");
      throw new Error(
        `AppHeader Flows menu did not open after ${clicks} trigger clicks (aria-expanded=${expanded}).`,
        { cause },
      );
    }
  }

  async function clickOutsideHeader() {
    if (page) {
      const viewport = page.viewportSize();
      return page.mouse.click(viewport.width - 16, Math.max(0, viewport.height - 80));
    }
    if (runtime.appleScript) {
      const rect = await runtime.windowRect();
      return runtime.clickPointer(rect.x + rect.width - 16, rect.y + Math.max(0, rect.height - 80));
    }
    const viewport = await execute(() => ({
      width: document.documentElement.clientWidth,
      height: document.documentElement.clientHeight,
    }));
    await command("POST", "/actions", { actions: [{
      type: "pointer", id: "flow-menu-outside",
      parameters: { pointerType: "mouse" },
      actions: [
        {
          type: "pointerMove",
          duration: 0,
          origin: "viewport",
          x: viewport.width - 16,
          y: Math.max(0, viewport.height - 80),
        },
        { type: "pointerDown", button: 0 },
        { type: "pointerUp", button: 0 },
      ],
    }] });
    await command("DELETE", "/actions");
  }

  async function dismissHeader(method) {
    if (method === "escape") await press("Escape");
    else await clickOutsideHeader();
    await waitFor(async () => !(await controls.read("flow-action-new-flow")).exists,
    `AppHeader Flows menu to close via ${method}`);
  }

  async function flowEntries() {
    if (!runtime.appleScript) {
      return execute(() => [...document.querySelectorAll(".flows-list-container .flow-list-item")]
        .map(item => ({ id: item.dataset.flowId, name: item.querySelector(".flow-item-name")?.textContent.trim() ?? "" })));
    }
    let output;
    await waitForAccessibility(async () => {
      output = await runtime.appleScript(`
      set resultText to ""
      set candidates to entire contents of front window
      repeat with candidate in candidates
        try
          set identifier to value of attribute "AXDOMIdentifier" of candidate as text
          if identifier starts with "flow-list-item-" then
            set itemName to name of candidate as text
            set resultText to resultText & identifier & (character id 31) & itemName & (character id 30)
          end if
        on error errorText number errorNumber
          if errorNumber is not -25205 and errorNumber is not -1728 and errorNumber is not -1700 then error errorText number errorNumber
        end try
      end repeat
      return resultText
      `);
      return true;
    }, "Flows list accessibility tree");
    return output.split("\u001e").filter(Boolean).map(line => {
      const [identifier, name = ""] = line.split("\u001f");
      return { id: identifier.slice("flow-list-item-".length), name };
    });
  }

  const adapter = {
    desktop,
    hasNativeMenu,
    native,
    async state() {
      return { flows: await flowEntries() };
    },
    async showFlowPanel() {
      if (!(await controls.read("sidebar-flows-toggle")).pressed) {
        await controls.click("sidebar-flows-toggle");
      }
      if (runtime.appleScript) {
        await waitFor(async () => (await controls.read("sidebar-flows-toggle")).pressed,
          "Flows sidebar to become active");
      } else {
        await waitFor(async () => (await controls.read("flows-left-panel")).exists,
          "Flows left panel");
      }
    },
    async menuStates() {
      await openHeader();
      if (runtime.appleScript) {
        const values = {};
        for (const [action, id] of [
          ["new-flow", "flow-action-new-flow"],
          ["import-flow", "flow-action-import-flow"],
          ["export-flow", "flow-action-export-flow"],
          ["delete-flow", "flow-action-delete-flow"],
        ]) {
          const item = await controls.read(id);
          values[action] = { exists: item.exists, disabled: item.disabled, text: item.text ?? "" };
        }
        return values;
      }
      return execute(() => Object.fromEntries([
        ["new-flow", "flow-action-new-flow"],
        ["import-flow", "flow-action-import-flow"],
        ["export-flow", "flow-action-export-flow"],
        ["delete-flow", "flow-action-delete-flow"],
      ].map(([action, id]) => {
        const element = document.getElementById(id);
        return [action, {
          exists: Boolean(element),
          disabled: element?.disabled ?? false,
          text: element?.textContent.trim() ?? "",
        }];
      })));
    },
    async menuLabels() {
      await openHeader();
      if (runtime.appleScript) {
        const labels = {};
        for (const [action, id] of [
          ["new-flow", "flow-action-new-flow"],
          ["import-flow", "flow-action-import-flow"],
          ["export-flow", "flow-action-export-flow"],
          ["delete-flow", "flow-action-delete-flow"],
        ]) labels[action] = (await controls.read(id)).text ?? "";
        return labels;
      }
      return execute(() => Object.fromEntries([
        ["new-flow", "flow-action-new-flow"],
        ["import-flow", "flow-action-import-flow"],
        ["export-flow", "flow-action-export-flow"],
        ["delete-flow", "flow-action-delete-flow"],
      ].map(([key, id]) => [key, document.getElementById(id)?.textContent.trim() ?? ""])));
    },
    async dismiss(method) {
      await openHeader();
      await dismissHeader(method);
      if (hasNativeMenu) {
        await native.dismissMenu(method, clickOutsideHeader);
      }
    },
    async openHeader() {
      await openHeader();
    },
    async closeHeader(method = "escape") {
      await dismissHeader(method);
    },
    async setWidth(width) {
      if (page) {
        await page.setViewportSize({ width, height: 850 });
      } else {
        const current = await runtime.windowRect();
        await runtime.setWindowRect({ ...current, width });
      }
    },
    async responsiveSnapshot() {
      if (!runtime.appleScript) {
        return execute(() => {
          const menu = document.querySelector(".flow-actions-menu .dropdown-menu");
          const rect = menu?.getBoundingClientRect();
          return {
            width: document.documentElement.clientWidth,
            menu: rect ? {
              left: rect.left,
              right: rect.right,
              width: rect.width,
              scrollWidth: menu.scrollWidth,
              clientWidth: menu.clientWidth,
            } : null,
            menuLabels: [...(menu?.querySelectorAll(".dropdown-item, .dropdown-submenu-toggle") ?? [])]
              .map(item => item.textContent.trim()),
          };
        });
      }
      const windowRect = await runtime.windowRect();
      return { width: windowRect.width };
    },
    async act(action, route = "header", flowName) {
      if (route === "shortcut") {
        assert.ok(shortcutBindings[action], `No Flow keyboard shortcut is defined for ${action}.`);
        await press(shortcutBindings[action]);
        return;
      }
      if (route === "native") {
        assert.ok(hasNativeMenu, "The native Flows menu is unavailable on this test target.");
        return native.menuAction(action, flowName);
      }
      await openHeader();
      const parent = `#flow-action-${action}`;
      if (action === "new-flow" || action === "import-flow") {
        await click(parent);
        return;
      }
      await click(parent);
      if (!flowName) return;
      const entries = await flowEntries();
      const flow = entries.find(item => item.name === flowName);
      assert.ok(flow, `Flow "${flowName}" is present in the left Flows panel.`);
      const itemId = `flow-${action === "export-flow" ? "export" : "delete"}-${flow.id}`;
      await waitFor(async () => (await controls.read(itemId)).exists,
        `${action} entry for Flow "${flowName}"`);
      await click(`#${itemId}`);
    },
    async selectRoute(action) {
      if (action === "new-flow" || action === "import-flow") {
        // WebDriver keyboard actions cannot reliably invoke Windows' native Tauri accelerators.
        const includeShortcut = !(desktop && process.platform === "win32");
        return chooseFlowRoute(hasNativeMenu, undefined, includeShortcut);
      }
      return hasNativeMenu && Math.random() < 0.5 ? "native" : "header";
    },
    async createFileDialogMock(file, text, output) {
      if (!page) return;
      await page.evaluate(({ file, text, output }) => {
        window.__flowDialogRecords = [];
        window.__flowDialogOutput = null;
        window.__flowDialogCanceled = false;
        window.__flowSaveCanceled = false;
        const makeHandle = (name, contents) => ({
          kind: "file",
          name,
          async isSameEntry(other) { return other.name === name; },
          async queryPermission() { return "granted"; },
          async requestPermission() { return "granted"; },
          async getFile() { return new File([contents], name, { type: "application/json" }); },
          async createWritable() {
            return {
              async write(value) {
                window.__flowDialogOutput = { name, content: String(value) };
                window.__flowDialogRecords.push({
                  command: "write",
                  args: { path: output, content: String(value) },
                });
              },
              async close() {},
              async abort() {},
            };
          },
        });
        Object.defineProperty(window, "showOpenFilePicker", {
          configurable: true,
          value: async options => {
            window.__flowDialogRecords.push({ command: "open", args: options });
            if (window.__flowDialogCanceled) {
              throw new DOMException("The user aborted a request.", "AbortError");
            }
            return [makeHandle(file.split(/[\\/]/).at(-1), text)];
          },
        });
        Object.defineProperty(window, "showSaveFilePicker", {
          configurable: true,
          value: async options => {
            window.__flowDialogRecords.push({ command: "save", args: options });
            if (window.__flowSaveCanceled) {
              throw new DOMException("The user aborted a request.", "AbortError");
            }
            return makeHandle(output.split(/[\\/]/).at(-1), "");
          },
        });
      }, { file, text, output });
    },
    async cancelNextImport() {
      if (page) await page.evaluate(() => { window.__flowDialogCanceled = true; });
    },
    async allowNextImport() {
      if (page) await page.evaluate(() => { window.__flowDialogCanceled = false; });
    },
    async cancelNextExport() {
      if (page) await page.evaluate(() => { window.__flowSaveCanceled = true; });
    },
    async allowNextExport() {
      if (page) await page.evaluate(() => { window.__flowSaveCanceled = false; });
    },
    async dismissAutoSavePrompt() {
      await waitFor(async () => (await controls.read("file-autosave-cancel")).exists,
        "Auto-save choice after Flow import");
      await controls.click("file-autosave-cancel");
      await waitFor(async () => !(await controls.read("file-autosave-cancel")).exists,
        "Auto-save choice to close");
    },
    async dialogRecords() {
      if (!page) return [];
      return page.evaluate(() => window.__flowDialogRecords ?? []);
    },
    async exportedWebFile() {
      if (!page) return null;
      return page.evaluate(() => window.__flowDialogOutput);
    },
    async waitForFlow(name, expected = true) {
      await waitFor(async () => (await flowEntries()).some(flow => flow.name === name) === expected,
        `Flow "${name}" ${expected ? "to appear" : "to disappear"}`);
    },
    async assertEditorOpen(flowId) {
      await waitFor(async () =>
        (await controls.read(`flow-editor-${flowId}`)).exists,
      `Flow editor tab ${flowId}`);
    },
    async closeFlowTab(flowId) {
      const closeId = `flow-tab-close-${flowId}`;
      await waitFor(async () => (await controls.read(closeId)).exists, `Close button for Flow tab ${flowId}`);
      await controls.click(closeId);
      await waitFor(async () =>
        !(await controls.read(`flow-tab-${flowId}`)).exists,
      `Flow tab ${flowId} to close`);
    },
    async waitForNoFlowTab(flowId) {
      await waitFor(async () => !(await controls.read(`flow-tab-${flowId}`)).exists,
        `Flow tab ${flowId} to close after deletion`);
    },
    async importedFlowListed(name) {
      if (!(await controls.read("sidebar-flows-toggle")).pressed) {
        await controls.click("sidebar-flows-toggle");
      }
      await waitFor(async () => {
        const entries = await flowEntries();
        return entries.some(item => item.name === name);
      }, `Imported Flow "${name}" in the left Flows panel`);
    },
    async menuItemName(flowId, kind) {
      await openHeader();
      await click(`#flow-action-${kind}`);
      const id = `flow-${kind === "export-flow" ? "export" : "delete"}-${flowId}`;
      await waitFor(async () => (await controls.read(id)).exists, `${kind} Flow submenu`);
      const label = (await controls.read(id)).text ?? "";
      await dismissHeader("escape");
      return label;
    },
    async modal(present = true) {
      if (runtime.appleScript) {
        await waitFor(async () => (await controls.read("flow-delete-modal-close")).exists === present,
          `Flow delete confirmation to be ${present ? "open" : "closed"}`);
        return;
      }
      await waitFor(async () => execute(isPresent =>
        Boolean(document.querySelector(".flow-delete-dialog[role=dialog]")) === isPresent,
      present), `Flow delete confirmation to be ${present ? "open" : "closed"}`);
    },
    async modalText() {
      if (runtime.appleScript) {
        const message = await controls.read("flow-delete-message");
        if (message.exists) return `${message.text ?? ""}\n${message.value ?? ""}`;
        return runtime.appleScript(`
          set targetElement to missing value
          set candidates to entire contents of front window
          repeat with candidate in candidates
            try
              set classNames to value of attribute "AXDOMClassList" of candidate as text
              if classNames contains "flow-delete-dialog" then
                set targetElement to contents of candidate
                exit repeat
              end if
            end try
          end repeat
          if targetElement is missing value then error "Flow delete confirmation not found."
          set resultText to ""
          repeat with candidate in entire contents of targetElement
            try
              set candidateName to name of candidate as text
              if candidateName is not "missing value" then set resultText to resultText & candidateName & linefeed
            end try
            try
              set candidateValue to value of candidate as text
              if candidateValue is not "missing value" then set resultText to resultText & candidateValue & linefeed
            end try
          end repeat
          return resultText
        `);
      }
      return execute(() => document.querySelector(".flow-delete-dialog[role=dialog]")?.textContent.trim() ?? "");
    },
    async modalButton(button) {
      const id = button === "close" ? "flow-delete-modal-close"
        : button === "cancel" ? "flow-delete-modal-cancel"
          : "flow-delete-modal-confirm";
      await controls.click(id);
    },
    async assertHealthy() {
      controls.assertHealthy?.();
    },
    labels: nativeLabelKeys,
  };
  return adapter;
}
