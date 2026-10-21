import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { chooseDownloadAction, exerciseDownloadables, findDownloadFile } from "./downloadables.mjs";
import { downloadablesAction, downloadablesActionForTarget } from "./downloadables-adapter.mjs";
import { exerciseDocumentation } from "./scenario.mjs";

const names = ["samples-jsonplaceholder-post.creq", "samples-public-apis.cenv", "source-tree.md"];
function adapter() {
  let imports = 0;
  const actions = [];
  return {
    actions,
    async visit() { actions.push("visit"); },
    async files() { return names.map(name => ({ name, open: !name.endsWith(".md") })); },
    async state() { return { imports }; },
    async cancelDownload(name) { actions.push(`cancel:${name}`); },
    async saveDownload(name) {
      actions.push(`save:${name}`);
      const source = await findDownloadFile(name);
      assert.ok(source, `Downloadable file not found: ${name}`);
      return readFile(source, "utf8");
    },
    async openCopy(name) { actions.push(`open:${name}`); imports++; },
    async resolveImportConflict() {},
    imported(name, parsed, before, after) { return after.imports === before.imports + 1; },
    async assertImported(name) { actions.push(`assert:${name}`); },
  };
}

test("Downloadables chooses two equally likely actions and rejects unsupported flags", () => {
  const limits = [];
  for (const [index, action] of ["download", "open"].entries()) {
    assert.equal(chooseDownloadAction(limit => { limits.push(limit); return index; }), action);
  }
  assert.deepEqual(limits, [2, 2]);
  for (const action of ["random", "download", "open", "both"]) assert.equal(downloadablesAction(action), action);
  assert.throws(() => downloadablesAction("skip"), /Invalid Downloadables action/);
});

test("only Windows desktop maps random and both to Open copy; Linux preserves native save coverage", () => {
  for (const platform of ["win32"]) {
    assert.equal(downloadablesActionForTarget("random", "desktop", platform), "open");
    assert.equal(downloadablesActionForTarget("both", "desktop", platform), "open");
    assert.equal(downloadablesActionForTarget("download", "desktop", platform), "download");
    assert.equal(downloadablesActionForTarget("both", "web", platform), "both");
  }
  assert.equal(downloadablesActionForTarget("both", "desktop", "darwin"), "both");
  for (const action of ["random", "both", "download", "open"]) {
    assert.equal(downloadablesActionForTarget(action, "desktop", "linux"), action);
  }
});

test("all-files mode verifies cancel/save contents and import for each supported file", async () => {
  const app = adapter();
  await exerciseDownloadables(app, { action: "both", all: true, log: () => {} });
  for (const name of names) {
    assert.ok(app.actions.includes(`cancel:${name}`));
    assert.ok(app.actions.includes(`save:${name}`));
    assert.equal(app.actions.includes(`open:${name}`), !name.endsWith(".md"));
    assert.equal(app.actions.includes(`assert:${name}`), !name.endsWith(".md"));
  }
});

test("random open selects one importable file, never a download-only guide", async () => {
  const app = adapter();
  await exerciseDownloadables(app, { draw: limit => limit - 1, log: () => {} });
  assert.deepEqual(app.actions.filter(value => value.startsWith("open:")), ["open:samples-public-apis.cenv"]);
  assert.ok(!app.actions.some(value => /^(save|cancel):/.test(value)));
});

test("random download checks both cancel and save without importing a copy", async () => {
  const app = adapter();
  await exerciseDownloadables(app, { draw: () => 0, log: () => {} });
  assert.ok(app.actions.includes(`cancel:${names[0]}`));
  assert.ok(app.actions.includes(`save:${names[0]}`));
  assert.ok(!app.actions.some(value => value.startsWith("open:")));
});

test("cancellation side effects and corrupted saved files fail explicitly", async () => {
  const app = adapter();
  app.cancelDownload = app.openCopy;
  await assert.rejects(exerciseDownloadables(app, { action: "download", draw: () => 0, log: () => {} }), /Cancel must not import/);
  const corrupted = adapter();
  corrupted.saveDownload = async () => "corrupted";
  await assert.rejects(exerciseDownloadables(corrupted, { action: "download", draw: () => 0, log: () => {} }), /Saved contents differ/);
});

test("a catalog without importable files or with duplicate names cannot pass", async () => {
  const app = adapter();
  app.files = async () => [{ name: "source-tree.md", open: false }];
  await assert.rejects(exerciseDownloadables(app, { action: "open", log: () => {} }), /No files support/);
  app.files = async () => [{ name: names[0], open: true }, { name: names[0], open: true }];
  await assert.rejects(exerciseDownloadables(app, { action: "download", log: () => {} }), /filenames must be unique/);
  app.files = async () => [{ name: names[0], open: false }];
  await assert.rejects(exerciseDownloadables(app, { action: "both", log: () => {} }), /must offer Open copy/);
});

test("topic navigation invokes the Downloadables hook and accepts only its intentional extra tabs", async () => {
  let docs = 0;
  let extra = 0;
  let title = "";
  let called = 0;
  const app = {
    documentationMethods: ["header"], releaseMethods: ["header"],
    async snapshot() { return { tabs: 2 + docs + extra, docs, title, body: title }; },
    async removeDocumentationTab() { docs = 0; },
    async open() { docs = 1; title = "Overview"; },
    async waitForArticle() {},
    async topics() { return ["Overview", "Downloadables"]; },
    async clickTopic(value) { title = value; },
    async openRelease() { title = "Release"; },
    async waitForRelease() {},
  };
  await exerciseDocumentation(app, 1, () => {}, async () => { extra++; called++; });
  assert.equal(called, 1);
});
