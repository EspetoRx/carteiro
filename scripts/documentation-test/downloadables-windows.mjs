import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { waitFor } from "../about-test/shared.mjs";
import { clickWebDriverSelector } from "../about-test/webdriver-interactions.mjs";
import { createDOMAdapter } from "./dom.mjs";

const elementKey = "element-6066-11e4-a52e-4f735466cecf";

export function createWindowsDownloadablesAdapter(runtime) {
  const { command } = runtime;
  const docs = createDOMAdapter(runtime);

  async function execute(fn, arg) {
    return command("POST", "/execute/sync", {
      script: `return (${fn.toString()})(...arguments);`,
      args: arg === undefined ? [] : [arg],
    });
  }

  async function elements(selector) {
    return command("POST", "/elements", { using: "css selector", value: selector });
  }

  async function click(selector) {
    await clickWebDriverSelector(command, selector);
  }

  async function unsupportedDownload() {
    throw new Error("Windows/Linux desktop does not automate native save dialogs; use --target=web or macOS for download scenarios.");
  }

  const state = () => execute(() => ({
    workspaces: JSON.parse(localStorage.getItem("carteiro_workspaces_data") || "[]"),
    environments: JSON.parse(localStorage.getItem("carteiro_environments") || "[]"),
    ...JSON.parse(localStorage.getItem("carteiro_open_tabs") || '{"tabs":[]}'),
    activeWorkspace: localStorage.getItem("carteiro_active_workspace_id"),
  }));

  function imported(name, parsed, before, after) {
    const extension = name.split(".").at(-1);
    if (extension === "cwsk") {
      return after.workspaces.some(ws => ws.name.startsWith(parsed.name) &&
        !before.workspaces.some(previous => previous.id === ws.id));
    }
    if (extension === "cenv") {
      return after.environments.some(env => env.name.startsWith(`${parsed.name} Copy`) &&
        !before.environments.some(previous => previous.id === env.id));
    }
    if (extension === "creq") return after.tabs.length >= before.tabs.length + (parsed.requests?.length ?? 1);
    const tab = after.tabs.find(tab => tab.id === after.activeTabId && tab.flowId);
    return !!tab && after.workspaces.some(ws => ws.flows?.some(flow =>
      flow.id === tab.flowId && (flow.id === parsed.id || flow.name === `${parsed.name} (Example)`)
    ));
  }

  return {
    async visit() {
      await docs.open("header");
      await docs.waitForArticle();
      await docs.search("");
      await docs.clickTopic("Downloadables");
      await waitFor(async () => (await elements(".docs-download-card")).length > 0, "Downloadables cards");
    },
    files: () => execute(() => [...document.querySelectorAll(".docs-download-card")].map(el => ({
      name: el.getAttribute("data-download-file"),
      open: !!el.querySelector(".docs-open-copy-button"),
    }))),
    state,
    cancelDownload: unsupportedDownload,
    saveDownload: unsupportedDownload,
    openCopy: name => click(`.docs-download-card[data-download-file=${JSON.stringify(name)}] .docs-open-copy-button`),
    async resolveImportConflict() {
      const currentValues = await execute(() =>
        [...document.querySelectorAll(".import-rename-input")].map(field => field.value));
      const fields = await elements(".import-rename-input");
      // The dialog may render between the two reads; the caller polls again.
      if (fields.length !== currentValues.length) return;
      for (const [index, field] of fields.entries()) {
        const id = field[elementKey];
        const text = `${currentValues[index]} Test-${randomUUID().slice(0, 8)}`;
        await command("POST", `/element/${id}/clear`, {});
        await command("POST", `/element/${id}/value`, { text });
        // WebKitGTK may drop Shift on typed characters; restore the exact value.
        await execute(({ index, text }) => {
          const input = document.querySelectorAll(".import-rename-input")[index];
          if (!input || input.value === text) return;
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, text);
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }, { index, text });
      }
      if (fields.length) await click('[role="dialog"]:has(.import-rename-input) .save-choice-primary');
    },
    imported,
    async assertImported(name, parsed, before, after) {
      const extension = name.split(".").at(-1);
      if (extension === "cwsk") {
        const ws = after.workspaces.find(ws => ws.name.startsWith(parsed.name) &&
          !before.workspaces.some(old => old.id === ws.id));
        assert.ok(ws.name.startsWith(parsed.name));
        assert.deepEqual(ws.requests, parsed.requests);
        assert.deepEqual(ws.folders, parsed.folders);
        assert.equal(ws.environments.length, (parsed.environments ?? []).length);
        assert.ok(await execute(name => [...document.querySelectorAll(".app-header .ws-name")]
          .some(el => el.textContent.includes(name)), ws.name));
      } else if (extension === "cenv") {
        const env = after.environments.find(env => env.name.startsWith(`${parsed.name} Copy`) &&
          !before.environments.some(old => old.id === env.id));
        assert.ok(env.name.startsWith(parsed.name));
        assert.deepEqual(env.variables.map(({ key, value }) => ({ key, value })),
          parsed.variables.map(({ key, value }) => ({ key, value })));
        assert.ok(await execute(name => [...document.querySelectorAll(".environment-variables-tab__environment")]
          .some(el => el.textContent.includes(name)), env.name));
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
        assert.ok(await execute(id => !!document.querySelector(`.tab-item.active[data-tab-id="${id}"]`),
          after.activeTabId));
      } else {
        const tab = after.tabs.find(tab => tab.id === after.activeTabId);
        const flow = after.workspaces.flatMap(ws => ws.flows ?? []).find(flow => flow.id === tab.flowId);
        assert.deepEqual(flow.steps, parsed.steps);
        assert.equal(await execute(() => document.querySelector('[aria-label="Flow name"]')?.value), flow.name);
      }
    },
  };
}
