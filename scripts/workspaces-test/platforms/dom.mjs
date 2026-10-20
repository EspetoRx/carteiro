import assert from "node:assert/strict";
import { createDOMSettingsAdapter } from "../../settings-test/dom.mjs";
import { waitFor } from "../../about-test/shared.mjs";
import { waitForWebDriverAppReady } from "../../about-test/webdriver-interactions.mjs";
import { bindings, workspaceActions } from "../options.mjs";
import { writeFile } from "node:fs/promises";
import { createNativeWorkspaceIO } from "./native.mjs";

export function createDOMWorkspaceAdapter(runtime) {
  const { page, command } = runtime;
  const controls = createDOMSettingsAdapter(runtime);
  const native = page ? undefined : createNativeWorkspaceIO(runtime);
  async function execute(fn, arg) {
    if (page) return page.evaluate(fn, arg);
    return command("POST", "/execute/sync", { script: `return (${fn.toString()})(...arguments);`, args: [arg] });
  }
  const adapter = {
    desktop: !page,
    hasNativeMenu: !page && process.platform === "win32",
    ...controls,
    async refresh() {
      if (page) {
        await page.reload();
        await page.locator(".app-loading-backdrop").waitFor({ state: "hidden" });
      } else {
        await command("POST", "/refresh", {});
        await waitForWebDriverAppReady(command);
      }
    },
    async snapshot() {
      const stored = await execute(() => localStorage.getItem("carteiro_workspaces_data"));
      if (stored) return execute(() => ({
          workspaces: JSON.parse(localStorage.getItem("carteiro_workspaces_data")),
          activeId: localStorage.getItem("carteiro_active_workspace_id") || "",
          label: document.querySelector("#workspace-selector-trigger")?.textContent.trim(),
        }));
      // Defaults are in memory until the first edit; read the actual selector
      // rather than inventing a persisted default workspace.
      await controls.click("workspace-selector-trigger");
      const current = await execute(() => {
        const items = [...document.querySelectorAll("[data-workspace-select]")];
        const active = items.find(item => item.getAttribute("aria-pressed") === "true");
        return {
          workspaces: items.filter(item => item.dataset.workspaceSelect).map(item => ({
            id: item.dataset.workspaceSelect, name: item.textContent.trim(),
          })),
          activeId: active?.dataset.workspaceSelect || "",
          label: document.querySelector("#workspace-selector-trigger")?.textContent.trim(),
        };
      });
      await controls.key("Escape");
      return current;
    },
    async header() {
      if (!await execute(() => document.querySelector("#workspace-menu-trigger")?.getAttribute("aria-expanded") === "true")) {
        await controls.click("workspace-menu-trigger");
      }
      await waitFor(() => execute(() => !!document.querySelector("#workspace-action-new-workspace")), "Workspace AppHeader menu");
    },
    async dismiss(method) {
      if (method === "escape") await controls.key("Escape");
      else if (page) await page.mouse.click(8, 150);
      else {
        await command("POST", "/actions", { actions: [{ type: "pointer", id: "workspace-outside",
          parameters: { pointerType: "mouse" }, actions: [
            { type: "pointerMove", duration: 0, origin: "viewport", x: 8, y: 150 },
            { type: "pointerDown", button: 0 }, { type: "pointerUp", button: 0 },
          ] }] });
        await command("DELETE", "/actions");
      }
      await waitFor(() => execute(() => !document.querySelector("#workspace-action-new-workspace")), "Workspace menu dismissal");
    },
    async menuStates() {
      await adapter.header();
      return execute(actions => Object.fromEntries(actions.map(action => {
        const item = document.getElementById(`workspace-action-${action}`);
        return [action, { exists: !!item, disabled: item?.disabled ?? false, text: item?.textContent.trim() }];
      })), workspaceActions);
    },
    async act(action, route = "header", workspaceId) {
      if (route === "shortcut") {
        assert.ok(bindings[action], `${action} has a shortcut`);
        await controls.key(bindings[action].replace("mod", process.platform === "darwin" ? "Meta" : "Control").replace("shift", "Shift"));
      } else if (route === "native") {
        await native.menuAction(action, workspaceId);
      } else {
        await adapter.header();
        await controls.click(`workspace-action-${action}`);
        if (workspaceId) await controls.click(`workspace-${action.startsWith("export") ? "export" : "delete"}-${workspaceId}`);
      }
    },
    async select(id) {
      await controls.click("workspace-selector-trigger");
      await controls.click(id ? `workspace-choice-${id}` : "workspace-choice-none");
      await waitFor(async () => (await adapter.snapshot()).activeId === id, `Workspace selection ${id || "No Workspace"}`);
    },
    async modal(kind, present = true) {
      await waitFor(() => execute(([kind, present]) =>
        !!document.querySelector(`.${kind}`) === present, [kind, present]), `${kind} ${present ? "opened" : "closed"}`);
    },
    async modalButton(kind, button) {
      const selector = button === "close" ? ".base-modal-close" : button === "cancel" ? ".save-choice-secondary" : ".save-choice-primary";
      const id = await execute(([kind, selector]) => {
        const el = document.querySelector(`.${kind} ${selector}`);
        assertElement(el);
        function assertElement(element) { if (!element) throw new Error(`Modal action not found: ${kind} ${selector}`); }
        el.id ||= `workspace-test-${kind}-${selector.slice(1)}`;
        return el.id;
      }, [kind, selector]);
      await controls.click(id);
    },
    async modalText(kind) {
      return execute(kind => document.querySelector(`.${kind}`)?.textContent ?? "", kind);
    },
    async duplicateError() {
      return execute(() => {
        const error = document.querySelector(".workspace-create-error");
        return { text: error?.textContent.trim(), color: error ? getComputedStyle(error).color : "", disabled: document.querySelector("#workspace-create-confirm")?.disabled };
      });
    },
    async importFile(trigger, file) {
      if (!page) return native.fileDialog(trigger, "open", file);
      await page.evaluate(() => {
        window.__workspaceOriginalOpenPicker = window.showOpenFilePicker;
        window.showOpenFilePicker = undefined;
      });
      try {
        const chooser = page.waitForEvent("filechooser");
        await trigger();
        const picker = await chooser;
        if (file) await picker.setFiles(file);
        else await page.locator('input[type="file"]').evaluate(el => el.dispatchEvent(new Event("cancel")));
      } finally {
        await page.evaluate(() => {
          window.showOpenFilePicker = window.__workspaceOriginalOpenPicker;
          delete window.__workspaceOriginalOpenPicker;
        });
      }
    },
    async exportFile(trigger, file) {
      if (!page) return native.fileDialog(trigger, "save", file);
      // Exercise cancellation and writing with real origin-private file handles,
      // without claiming to automate a browser/OS save dialog.
      await page.evaluate(async cancel => {
        const root = await navigator.storage.getDirectory();
        const directory = await root.getDirectoryHandle(`workspace-export-${crypto.randomUUID()}`, { create: true });
        window.__workspacePicker = { directory, called: false, closed: false, name: "" };
        window.showSaveFilePicker = async options => {
          const state = window.__workspacePicker;
          state.called = true;
          state.name = options.suggestedName;
          if (cancel) throw new DOMException("Cancelled by workspace test", "AbortError");
          const handle = await state.directory.getFileHandle(options.suggestedName, { create: true });
          const original = handle.createWritable.bind(handle);
          handle.createWritable = async () => {
            const writable = await original();
            const close = writable.close.bind(writable);
            writable.close = async () => { await close(); state.closed = true; };
            return writable;
          };
          return handle;
        };
      }, !file);
      await trigger();
      await page.waitForFunction(() => window.__workspacePicker.called);
      if (!file) {
        assert.deepEqual(await page.evaluate(async () => {
          const names = [];
          for await (const name of window.__workspacePicker.directory.keys()) names.push(name);
          return names;
        }), []);
        return true;
      }
      await page.waitForFunction(() => window.__workspacePicker.closed);
      const contents = await page.evaluate(async () => {
        const state = window.__workspacePicker;
        return (await (await state.directory.getFileHandle(state.name)).getFile()).text();
      });
      await writeFile(file, contents);
      return true;
    },
    async autoSavePrompt() {
      const id = await execute(() => {
        const button = document.querySelector(".save-choice-modal .create-actions .save-choice-secondary");
        if (!button) return null;
        button.id = "workspace-test-memory-only";
        return button.id;
      });
      if (id) await controls.click(id);
    },
    async responsive(width, workspaces) {
      if (page) await page.setViewportSize({ width, height: 900 });
      else await runtime.setWindowRect({ width, height: 850 });
      await adapter.header();
      const layout = await execute(() => {
        const menu = document.querySelector("#workspace-action-new-workspace").parentElement;
        const rect = menu.getBoundingClientRect();
        return { left: rect.left, right: rect.right, viewport: innerWidth,
          readable: [...menu.querySelectorAll("button")].filter(el => el.getClientRects().length)
            .every(el => el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== "hidden") };
      });
      assert.ok(layout.left >= 0 && layout.right <= layout.viewport + 1 && layout.readable, JSON.stringify(layout));
      await adapter.dismiss("escape");
      if (workspaces) {
        await controls.click("workspace-selector-trigger");
        const entries = await execute(() => [...document.querySelectorAll("[data-workspace-select]")]
          .filter(el => el.dataset.workspaceSelect).map(el => {
            const rect = el.getBoundingClientRect();
            return { name: el.textContent.trim(), title: el.title, width: rect.width,
              left: rect.left, right: rect.right, viewport: innerWidth };
          }));
        assert.deepEqual(entries.map(item => item.name), workspaces.map(item => item.name));
        assert.ok(entries.every(item => item.title === item.name && item.width > 0 &&
          item.left >= 0 && item.right <= item.viewport + 1), JSON.stringify(entries));
        await controls.key("Escape");
      }
    },
    native,
  };
  return adapter;
}
