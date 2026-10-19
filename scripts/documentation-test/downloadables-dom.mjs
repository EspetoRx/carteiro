import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createDOMAdapter } from "./dom.mjs";

export function createDOMDownloadablesAdapter(runtime) {
  if (!runtime.page) {
    throw new Error("Downloadables native save dialogs are currently automated on macOS only. Windows/Linux WebDriver cannot control OS dialogs; use --target=web for this scenario.");
  }
  const { page } = runtime;
  let applicationError;
  page.on("pageerror", error => { applicationError = error; });
  page.on("dialog", dialog => {
    applicationError = new Error(`Application dialog during Downloadables: ${dialog.message()}`);
    void dialog.dismiss().catch(error => { applicationError = error; });
  });
  const docs = createDOMAdapter(runtime);
  const card = name => page.locator(".docs-download-card").filter({ has: page.locator("code", { hasText: `docs/${name}` }) });
  let pickerInstalled = false;
  async function picker(mode) {
    if (!pickerInstalled) {
      await page.evaluate(() => {
        window.__downloadablesPicker = { mode: "", calls: [], closed: false };
        window.showSaveFilePicker = async options => {
          const state = window.__downloadablesPicker;
          state.calls.push(options);
          if (state.mode === "cancel") throw new DOMException("Cancelled by test", "AbortError");
          const handle = await state.directory.getFileHandle(options.suggestedName, { create: true });
          const createWritable = handle.createWritable.bind(handle);
          handle.createWritable = async (...args) => {
            const writable = await createWritable(...args);
            const close = writable.close.bind(writable);
            writable.close = async () => {
              await close();
              state.closed = true;
            };
            return writable;
          };
          return handle;
        };
      });
      pickerInstalled = true;
    }
    await page.evaluate(async value => {
      const root = await navigator.storage.getDirectory();
      const directory = await root.getDirectoryHandle(`downloadables-${crypto.randomUUID()}`, { create: true });
      Object.assign(window.__downloadablesPicker, { mode: value, calls: [], directory, closed: false });
    }, mode);
  }
  async function download(name, mode) {
    await picker(mode);
    await card(name).getByRole("button", { name: "Download", exact: true }).click();
    await page.waitForFunction(() => window.__downloadablesPicker.calls.length === 1);
    const options = await page.evaluate(() => window.__downloadablesPicker.calls[0]);
    assert.equal(options.suggestedName, name);
    assert.ok(Object.values(options.types[0].accept).flat().includes(`.${name.split(".").at(-1)}`));
    if (mode === "cancel") {
      assert.deepEqual(await page.evaluate(async () => {
        const names = [];
        for await (const name of window.__downloadablesPicker.directory.keys()) names.push(name);
        return names;
      }), []);
      return;
    }
    await page.waitForFunction(() => window.__downloadablesPicker.closed);
    return page.evaluate(async filename => {
      const handle = await window.__downloadablesPicker.directory.getFileHandle(filename);
      return (await handle.getFile()).text();
    }, name);
  }
  const state = () => {
    if (applicationError) throw applicationError;
    return page.evaluate(() => ({
      workspaces: JSON.parse(localStorage.getItem("carteiro_workspaces_data") || "[]"),
      environments: JSON.parse(localStorage.getItem("carteiro_environments") || "[]"),
      ...JSON.parse(localStorage.getItem("carteiro_open_tabs") || '{"tabs":[]}'),
      activeWorkspace: localStorage.getItem("carteiro_active_workspace_id"),
    }));
  };
  function imported(name, parsed, before, after) {
    const extension = name.split(".").at(-1);
    if (extension === "cwsk") return after.workspaces.some(ws => ws.name.startsWith(parsed.name) && !before.workspaces.some(previous => previous.id === ws.id));
    if (extension === "cenv") return after.environments.some(env => env.name.startsWith(`${parsed.name} Copy`) && !before.environments.some(previous => previous.id === env.id));
    if (extension === "creq") return after.tabs.length >= before.tabs.length + (parsed.requests?.length ?? 1);
    const tab = after.tabs.find(tab => tab.id === after.activeTabId && tab.flowId);
    return !!tab && after.workspaces.some(ws => ws.flows?.some(flow => flow.id === tab.flowId &&
      (flow.id === parsed.id || flow.name === `${parsed.name} (Example)`)));
  }
  return {
    async visit() {
      await docs.open("header");
      await docs.search("");
      await docs.clickTopic("Downloadables");
      await page.locator(".docs-download-card").first().waitFor();
    },
    files: () => page.locator(".docs-download-card").evaluateAll(cards => cards.map(el => ({
      name: el.getAttribute("data-download-file"),
      open: !!el.querySelector(".docs-open-copy-button"),
    }))),
    state,
    cancelDownload: name => download(name, "cancel"),
    saveDownload: name => download(name, "save"),
    openCopy: name => card(name).getByRole("button", { name: "Open copy", exact: true }).click(),
    async resolveImportConflict() {
      const fields = page.locator(".import-rename-input");
      const count = await fields.count();
      for (let index = 0; index < count; index++) {
        const field = fields.nth(index);
        await field.fill(`${await field.inputValue()} Test-${randomUUID().slice(0, 8)}`);
      }
      if (count) await page.locator('[role="dialog"]:has(.import-rename-input) .save-choice-primary').click();
    },
    imported,
    async assertImported(name, parsed, before, after) {
      const extension = name.split(".").at(-1);
      if (extension === "cwsk") {
        const ws = after.workspaces.find(ws => ws.name.startsWith(parsed.name) && !before.workspaces.some(old => old.id === ws.id));
        assert.ok(ws.name.startsWith(parsed.name));
        assert.deepEqual(ws.requests, parsed.requests);
        assert.deepEqual(ws.folders, parsed.folders);
        assert.equal(ws.environments.length, (parsed.environments ?? []).length);
        await page.locator(".app-header .ws-name").filter({ hasText: ws.name }).waitFor();
      } else if (extension === "cenv") {
        const env = after.environments.find(env => env.name.startsWith(`${parsed.name} Copy`) && !before.environments.some(old => old.id === env.id));
        assert.ok(env.name.startsWith(parsed.name));
        assert.deepEqual(env.variables.map(({ key, value }) => ({ key, value })), parsed.variables.map(({ key, value }) => ({ key, value })));
        await page.locator(".environment-variables-tab__environment").filter({ hasText: env.name }).waitFor();
      } else if (extension === "creq") {
        const requests = parsed.requests ?? [parsed.request];
        const added = after.tabs.filter(tab => !before.tabs.some(old => old.id === tab.id));
        assert.equal(added.length, requests.length);
        for (const [i, request] of requests.entries()) {
          assert.equal(added[i].url, request.url);
          assert.equal(added[i].method, request.method);
          assert.equal(added[i].protocol, request.protocol || "http");
        }
        assert.ok(added.some(tab => tab.id === after.activeTabId));
        await page.locator(`.tab-item.active[data-tab-id="${after.activeTabId}"]`).waitFor();
      } else {
        const tab = after.tabs.find(tab => tab.id === after.activeTabId);
        const flow = after.workspaces.flatMap(ws => ws.flows ?? []).find(flow => flow.id === tab.flowId);
        assert.deepEqual(flow.steps, parsed.steps);
        await page.getByRole("textbox", { name: "Flow name", exact: true }).waitFor();
        assert.equal(await page.getByRole("textbox", { name: "Flow name", exact: true }).inputValue(), flow.name);
      }
    },
  };
}
