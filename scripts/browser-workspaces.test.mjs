import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServer, preview } from "vite";
import { chromium } from "playwright";

let vite;
let browser;
let origin;

before(async () => {
  vite = await createServer({
    cacheDir: "node_modules/.vite-web-workspaces",
    server: { host: "127.0.0.1", port: 0, strictPort: false },
    optimizeDeps: {
      entries: [],
      noDiscovery: true,
      include: ["vue", "@guolao/vue-monaco-editor", "ajv", "ajv/dist/2020.js", "yaml", "@phosphor-icons/vue", "@iconify/vue/offline"],
    },
  });
  await vite.listen();
  origin = vite.resolvedUrls.local[0];
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  await vite?.close();
});

async function withPage(run) {
  const context = await browser.newContext({ locale: "en-US" });
  const page = await context.newPage();
  await page.route("**/workspace-test", route => route.fulfill({
    contentType: "text/html", body: '<html><body><div id="host"></div></body></html>',
  }));
  await page.goto(`${origin}workspace-test`);
  try { await run(page); }
  finally { await context.close(); }
}

async function mountPersistence(page, initial = "Fixture workspace") {
  await page.evaluate(async (initial) => {
    const { createApp, h, nextTick } = await import("/node_modules/.vite-web-workspaces/deps/vue.js");
    const { useWorkspacePersistence } = await import("/src/composables/workspaces/useWorkspacePersistence.ts");
    const backup = await import("/src/utils/workspaces/browserWorkspaceBackup.ts");
    if (initial !== null) {
      localStorage.setItem("carteiro_workspaces_data", JSON.stringify([{
        id: "fixture", name: initial, folders: [], requests: [],
        environments: [], flows: [], activeEnvId: null,
      }]));
    }
    const state = { nextTick, backup };
    state.app = createApp({
      setup() { state.api = useWorkspacePersistence(); return () => h("div"); },
    });
    state.app.mount("#host");
    window.fixture = state;
    await nextTick();
    await backup.loadBrowserWorkspaceBackups();
  }, initial);
}

test("workspace snapshots persist latest and previous session, including quota-failed edits", async () => {
  await withPage(async page => {
    await mountPersistence(page);
    assert.equal(await page.evaluate(() => localStorage.getItem("carteiro_active_workspace_id")), "fixture");
    await page.reload();
    await mountPersistence(page, null);
    const result = await page.evaluate(async () => {
      const state = window.fixture;
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key === "carteiro_workspaces_data") throw new DOMException("Quota fixture", "QuotaExceededError");
        return original.call(this, key, value);
      };
      state.api.workspaces.value[0].name = "Quota edit";
      await state.nextTick();
      Storage.prototype.setItem = original;
      const snapshots = await state.backup.loadBrowserWorkspaceBackups();
      return {
        names: snapshots.map(copy => copy.workspaces[0].name).sort(),
        localError: state.backup.browserWorkspaceStorage.localError.value,
        stored: JSON.parse(localStorage.getItem("carteiro_workspaces_data"))[0].name,
      };
    });
    assert.deepEqual(result.names, ["Fixture workspace", "Quota edit"]);
    assert.equal(result.stored, "Fixture workspace");
    assert.match(result.localError, /Quota fixture/);
    await page.reload();
    const recovered = await page.evaluate(async () => {
      const { loadBrowserWorkspaceBackups } = await import("/src/utils/workspaces/browserWorkspaceBackup.ts");
      return (await loadBrowserWorkspaceBackups()).map(copy => copy.workspaces[0].name).sort();
    });
    assert.deepEqual(recovered, ["Fixture workspace", "Quota edit"]);
  });
});

test("corrupt primary storage is not overwritten and valid recovery remains available", async () => {
  await withPage(async page => {
    await mountPersistence(page);
    await page.evaluate(() => localStorage.setItem("carteiro_workspaces_data", "{broken"));
    await page.reload();
    await mountPersistence(page, null);
    const result = await page.evaluate(async () => ({
      raw: localStorage.getItem("carteiro_workspaces_data"),
      error: window.fixture.backup.browserWorkspaceStorage.localError.value,
      copies: (await window.fixture.backup.loadBrowserWorkspaceBackups()).map(copy => copy.workspaces[0].name),
    }));
    assert.equal(result.raw, "{broken");
    assert.ok(result.error);
    assert.deepEqual(result.copies, ["Fixture workspace"]);
  });
});

test("IndexedDB failure is explicit and a later save retries successfully", async () => {
  await withPage(async page => {
    const result = await page.evaluate(async () => {
      const backup = await import("/src/utils/workspaces/browserWorkspaceBackup.ts");
      const workspace = { id: "retry", name: "Retry", folders: [], requests: [], environments: [] };
      const original = IDBFactory.prototype.open;
      IDBFactory.prototype.open = () => { throw new DOMException("Blocked fixture", "SecurityError"); };
      await backup.saveBrowserWorkspaceBackup([workspace]);
      const failed = backup.browserWorkspaceStorage.backupError.value;
      IDBFactory.prototype.open = original;
      await backup.saveBrowserWorkspaceBackup([workspace]);
      return {
        failed,
        error: backup.browserWorkspaceStorage.backupError.value,
        copies: (await backup.loadBrowserWorkspaceBackups()).length,
      };
    });
    assert.match(result.failed, /Blocked fixture/);
    assert.equal(result.error, "");
    assert.equal(result.copies, 1);
  });
});

test("Web tools expose import, export, recovery copies and persistence denial accessibly", async () => {
  await withPage(async page => {
    await mountPersistence(page);
    await page.evaluate(async () => {
      window.fixture.app.unmount();
      const { createApp, h } = await import("/node_modules/.vite-web-workspaces/deps/vue.js");
      const { default: Tools } = await import("/src/components/workspaces/WebWorkspaceTools.vue");
      navigator.storage.persist = async () => false;
      window.actions = [];
      createApp({
        setup: () => () => h(Tools, {
          hasActiveWorkspace: true,
          onImportFile: () => window.actions.push("import"),
          onExport: () => window.actions.push("export"),
          onRecover: workspace => { workspace.name = "Recovered"; window.actions.push(workspace.id); },
        }),
      }).mount("#host");
    });
    await page.locator("summary").click();
    await page.getByRole("button", { name: "Import Workspace (.cwsk)", exact: true }).click();
    await page.getByRole("button", { name: "Export Active Workspace (.cwsk)", exact: true }).click();
    await page.getByRole("button", { name: "Find recovery copies" }).click();
    await page.getByRole("button", { name: "Import a recovered copy: Fixture workspace" }).click();
    await page.getByRole("button", { name: "Request persistent storage" }).click();
    await page.getByRole("status").filter({ hasText: "Persistence unavailable or denied" }).waitFor();
    assert.deepEqual(await page.evaluate(() => window.actions), ["import", "export", "fixture"]);
    assert.equal(await page.evaluate(async () =>
      (await window.fixture.backup.loadBrowserWorkspaceBackups())[0].workspaces[0].name), "Fixture workspace");
  });
});

test("browsers without file pickers upload and download the same portable .cwsk format", async () => {
  await withPage(async page => {
    const chooser = page.waitForEvent("filechooser");
    await page.evaluate(() => {
      window.showOpenFilePicker = undefined;
      window.showSaveFilePicker = undefined;
      window.importPromise = import("/src/utils/files/fileSystem.ts").then(async files => {
        const path = await files.open({ filters: [{ name: "Workspace", extensions: ["cwsk"] }] });
        if (!path) throw new Error("Import was cancelled");
        return { text: await files.readTextFile(path), autosave: files.canAutoSaveFile(path), recover: files.canRecoverFile(path) };
      });
    });
    const content = JSON.stringify({ name: "Portable", folders: [], requests: [], environments: [] });
    await (await chooser).setFiles({
      name: "portable.cwsk", mimeType: "application/json", buffer: Buffer.from(content),
    });
    assert.deepEqual(await page.evaluate(() => window.importPromise), { text: content, autosave: false, recover: false });
    const download = page.waitForEvent("download");
    await page.evaluate(async content => {
      const files = await import("/src/utils/files/fileSystem.ts");
      const path = await files.save({ defaultPath: "portable.cwsk" });
      await files.writeTextFile(path, content);
    }, content);
    const exported = await download;
    assert.equal(exported.suggestedFilename(), "portable.cwsk");
    const stream = await exported.createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    assert.equal(Buffer.concat(chunks).toString(), content);
  });
});

test("compatible file handles support permissioned autosave and recovery after reload", async () => {
  await withPage(async page => {
    const result = await page.evaluate(async () => {
      const root = await navigator.storage.getDirectory();
      const handle = await root.getFileHandle("native.cwsk", { create: true });
      window.showOpenFilePicker = async () => [handle];
      const files = await import("/src/utils/files/fileSystem.ts");
      const path = await files.open();
      await files.authorizeFileWrite(path);
      await files.writeTextFile(path, '{"name":"Native"}');
      localStorage.setItem("test-handle", path);
      return { path, auto: files.canAutoSaveFile(path), recovery: files.canRecoverFile(path) };
    });
    assert.equal(result.auto, true);
    assert.equal(result.recovery, true);
    await page.reload();
    assert.equal(await page.evaluate(async () => {
      const files = await import("/src/utils/files/fileSystem.ts");
      return files.readTextFile(localStorage.getItem("test-handle"));
    }), '{"name":"Native"}');
  });
});

test("recovery uses the application importer and renames conflicts without replacing existing workspaces", async () => {
  await withPage(async page => {
    await page.evaluate(async () => {
      const backup = await import("/src/utils/workspaces/browserWorkspaceBackup.ts");
      await backup.saveBrowserWorkspaceBackup([{
        id: "recovery-only", name: "Recovery only",
        folders: [], environments: [],
        requests: [{ id: "original-request", name: "Recovered request", method: "GET", folderId: null, url: "https://example.test" }],
        flows: [{
          id: "original-flow", name: "Recovered flow", globalDelayMs: 0, createdAt: 1, updatedAt: 1,
          steps: [{ id: "original-step", requestId: "original-request", delayMs: 0, preRequestScript: "", testScript: "" }],
          lastRun: {
            flowId: "original-flow", status: "completed", currentStepId: "original-step",
            results: [{ stepId: "original-step", requestId: "original-request", durationMs: 1 }],
          },
        }],
      }]);
    });
    await page.goto(origin);
    await page.locator(".app-loading-backdrop").waitFor({ state: "hidden" });
    await page.locator(".web-workspace-tools summary").click();
    await page.getByRole("button", { name: "Find recovery copies" }).click();
    const restore = page.getByRole("button", { name: "Import a recovered copy: Recovery only" });
    await restore.click();
    await page.waitForFunction(() =>
      JSON.parse(localStorage.getItem("carteiro_workspaces_data")).some(item => item.name === "Recovery only"));
    await restore.click();
    await page.locator(".import-rename-input").fill("Recovery renamed");
    await page.getByRole("dialog").getByRole("button", { name: "Import", exact: true }).click();
    await page.waitForFunction(() =>
      JSON.parse(localStorage.getItem("carteiro_workspaces_data")).some(item => item.name === "Recovery renamed"));
    const workspaces = await page.evaluate(() => JSON.parse(localStorage.getItem("carteiro_workspaces_data")));
    assert.deepEqual(workspaces.map(item => item.name).sort(), ["Default Workspace", "Recovery only", "Recovery renamed"]);
    assert.equal(new Set(workspaces.map(item => item.id)).size, 3);
    const recovered = workspaces.filter(item => item.name.startsWith("Recovery"));
    assert.equal(new Set(recovered.map(item => item.requests[0].id)).size, 2);
    assert.equal(new Set(recovered.map(item => item.flows[0].id)).size, 2);
    for (const workspace of recovered) {
      const flow = workspace.flows[0];
      assert.notEqual(workspace.requests[0].id, "original-request");
      assert.notEqual(flow.id, "original-flow");
      assert.equal(flow.steps[0].requestId, workspace.requests[0].id);
      assert.equal(flow.lastRun.flowId, flow.id);
      assert.equal(flow.lastRun.currentStepId, flow.steps[0].id);
      assert.equal(flow.lastRun.results[0].stepId, flow.steps[0].id);
      assert.equal(flow.lastRun.results[0].requestId, workspace.requests[0].id);
    }
  });
});

test("desktop keeps local workspace persistence and does not render Web-only tools", async () => {
  await withPage(async page => {
    await page.evaluate(() => { window.isTauri = true; });
    await page.evaluate(async () => {
      const { createApp, h, nextTick } = await import("/node_modules/.vite-web-workspaces/deps/vue.js");
      const { useWorkspacePersistence } = await import("/src/composables/workspaces/useWorkspacePersistence.ts");
      const { default: Panel } = await import("/src/components/workspaces/WorkspacesPanel.vue");
      const backup = await import("/src/utils/workspaces/browserWorkspaceBackup.ts");
      let state;
      createApp({
        setup() {
          state = useWorkspacePersistence();
          return () => h(Panel, {
            workspaces: state.workspaces.value,
            activeWorkspaceId: state.activeWorkspaceId.value,
            tabs: [],
          });
        },
      }).mount("#host");
      state.workspaces.value[0].name = "Desktop edit";
      await nextTick();
      window.desktopResult = {
        stored: JSON.parse(localStorage.getItem("carteiro_workspaces_data"))[0].name,
        copyDate: backup.browserWorkspaceStorage.savedAt.value,
      };
    });
    assert.equal(await page.locator(".web-workspace-tools").count(), 0);
    assert.deepEqual(await page.evaluate(() => window.desktopResult), { stored: "Desktop edit", copyDate: "" });
  });
});

test("production build runs from a GitHub Pages-style subdirectory without a backend", async () => {
  const server = await preview({
    base: "/carteiro/",
    preview: { host: "127.0.0.1", port: 0, strictPort: false },
  });
  const page = await browser.newPage({ locale: "en-US" });
  await page.addInitScript(() => {
    window.showOpenFilePicker = undefined;
    window.showSaveFilePicker = undefined;
  });
  const errors = [];
  const failed = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("response", response => {
    if (response.status() >= 400) failed.push(`${response.status()} ${response.url()}`);
  });
  try {
    await page.goto(server.resolvedUrls.local[0]);
    await page.locator(".app-loading-backdrop").waitFor({ state: "hidden" });
    await page.locator(".web-workspace-tools summary").waitFor();
    await page.locator(".web-workspace-tools summary").click();
    const workspace = {
      id: "portable", name: "Portable static workspace",
      folders: [{ id: "folder", name: "Requests", parentId: null }],
      requests: [{ id: "request", name: "Portable GET", folderId: "folder", method: "GET", url: "https://example.test", queryParams: [], headerParams: [], auth: { type: "none" } }],
      environments: [],
      flows: [{ id: "flow", name: "Portable flow", steps: [], globalDelayMs: 0, createdAt: 1, updatedAt: 1 }],
    };
    const [importChooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.getByRole("button", { name: "Import Workspace (.cwsk)", exact: true }).click(),
    ]);
    await importChooser.setFiles({
      name: "portable.cwsk", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(workspace)),
    });
    await page.getByRole("status").filter({ hasText: "Recovery copy saved:" }).waitFor();
    await page.waitForFunction(() =>
      JSON.parse(localStorage.getItem("carteiro_workspaces_data")).some(item => item.name === "Portable static workspace"));
    const downloaded = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export Active Workspace (.cwsk)", exact: true }).click();
    const exportFile = await downloaded;
    const chunks = [];
    for await (const chunk of await exportFile.createReadStream()) chunks.push(chunk);
    const exported = JSON.parse(Buffer.concat(chunks).toString());
    assert.equal(exported.name, workspace.name);
    assert.deepEqual(exported.requests, workspace.requests);
    assert.deepEqual(exported.flows, workspace.flows);
    assert.equal(exported.projectPath, undefined);
    await page.reload();
    await page.locator(".app-loading-backdrop").waitFor({ state: "hidden" });
    await page.locator(".web-workspace-tools summary").click();
    await page.getByRole("button", { name: "Find recovery copies" }).click();
    await page.getByRole("button", { name: `Import a recovered copy: ${workspace.name}` }).first().waitFor();
    await page.evaluate(() => localStorage.setItem("carteiro_workspaces_data", "{broken"));
    await page.reload();
    const alert = page.getByRole("dialog").filter({ hasText: "Workspace storage failed:" });
    await alert.waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("carteiro_workspaces_data")), "{broken");
    await alert.getByRole("button", { name: "OK", exact: true }).click();
    await page.locator(".web-workspace-tools summary").click();
    await page.getByRole("button", { name: "Find recovery copies" }).click();
    await page.getByRole("button", { name: `Import a recovered copy: ${workspace.name}` }).first().click();
    await page.waitForFunction(() => {
      const raw = localStorage.getItem("carteiro_workspaces_data");
      return raw?.startsWith("[") && JSON.parse(raw).some(item => item.name === "Portable static workspace");
    });
    assert.deepEqual(errors, []);
    assert.deepEqual(failed, []);
    assert.match(page.url(), /\/carteiro\/$/);
  } finally {
    await page.close();
    await new Promise((resolve, reject) => server.httpServer.close(error => error ? reject(error) : resolve()));
  }
});
