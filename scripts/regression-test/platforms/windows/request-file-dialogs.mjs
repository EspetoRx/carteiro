import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { waitFor } from "../../../about-test/shared.mjs";
import { clickWebDriverSelector } from "../../../about-test/webdriver-interactions.mjs";
import { createNativeWorkspaceIO } from "../../../workspaces-test/platforms/native.mjs";

export async function exerciseWindowsRequestFileDialogs(runtime, log = console.log) {
  if (process.platform !== "win32" || runtime.page || runtime.appleScript) {
    throw new Error("Native Windows request dialogs require the Windows desktop runtime.");
  }

  const directory = await mkdtemp(path.join(tmpdir(), "carteiro-requests-test-"));
  const input = path.join(directory, "native-dialog-requests.creq");
  const singleOutput = path.join(directory, "native-dialog-export.creq");
  const batchOutput = path.join(directory, "batch-export");
  const fixtures = [
    {
      name: "Windows dialog GET",
      method: "GET",
      protocol: "http",
      url: "https://example.invalid/windows-dialog",
      queryParams: [{ id: "query", key: "fixture", value: "import", enabled: true }],
      headerParams: [{ id: "header", key: "X-Fixture", value: "native-dialog", enabled: true }],
      auth: { type: "none" },
      body: "",
    },
    {
      name: "Windows dialog POST",
      method: "POST",
      protocol: "http",
      url: "https://example.invalid/windows-dialog",
      queryParams: [],
      headerParams: [],
      auth: { type: "none" },
      body: '{"source":"native-dialog"}',
    },
  ];
  const native = createNativeWorkspaceIO(runtime);
  async function execute(fn, args = []) {
    return runtime.command("POST", "/execute/sync", {
      script: `return (${fn.toString()})(...arguments);`,
      args,
    });
  }
  async function click(selector) {
    await clickWebDriverSelector(runtime.command, selector);
  }
  async function clickAction(id) {
    const open = await execute(() =>
      document.querySelector("#requests-menu-trigger")?.classList.contains("active"),
    );
    if (!open) await click("#requests-menu-trigger");
    await click(`#requests-menu-${id}`);
  }
  async function titles() {
    return execute(() => [...document.querySelectorAll(".tabs-shell .tab-title")]
      .map(element => element.textContent.trim()));
  }

  try {
    await writeFile(input, JSON.stringify({
      version: "1.0",
      name: "Windows native request dialog fixture",
      requests: fixtures,
    }, null, 2));
    await mkdir(batchOutput);

    const beforeCancel = await titles();
    await native.fileDialog(() => clickAction("open-request"), "open", null);
    assert.deepEqual(await titles(), beforeCancel, "Cancelling native request import leaves tabs unchanged");

    await native.fileDialog(() => clickAction("open-request"), "open", input);
    await waitFor(() => execute(() => Boolean(document.querySelector(".save-choice-modal"))),
      "request import autosave prompt");
    await click(".save-choice-modal .save-choice-secondary");
    await waitFor(async () => {
      const opened = await titles();
      return fixtures.every(fixture => opened.includes(fixture.name));
    }, "requests imported from the native Windows file dialog");
    assert.deepEqual(await titles(), fixtures.map(fixture => fixture.name));

    const beforeCancelledSave = (await readdir(directory)).sort();
    await native.fileDialog(() => clickAction("save-request"), "save", null);
    assert.deepEqual((await readdir(directory)).sort(), beforeCancelledSave,
      "Cancelling native request export creates no file");

    await native.fileDialog(() => clickAction("save-request"), "save", singleOutput);
    await waitFor(async () => {
      try { return (await readFile(singleOutput, "utf8")).length > 0; }
      catch (error) { if (error.code === "ENOENT") return false; throw error; }
    }, "request exported through the native Windows save dialog");
    const single = JSON.parse(await readFile(singleOutput, "utf8"));
    assert.equal(single.name, fixtures[1].name);
    assert.equal(single.request.method, fixtures[1].method);
    assert.equal(single.request.url, fixtures[1].url);
    assert.equal(single.request.body, fixtures[1].body);

    await native.fileDialog(() => clickAction("save-multiple-requests"), "directory", null);
    assert.deepEqual(await readdir(batchOutput), [], "Cancelling batch export creates no files");
    await native.fileDialog(() => clickAction("save-multiple-requests"), "directory", batchOutput);
    await waitFor(async () => (await readdir(batchOutput)).length === fixtures.length,
      "requests exported through the native Windows directory dialog");
    const exportedFiles = (await readdir(batchOutput)).sort();
    assert.deepEqual(exportedFiles, ["Windows_dialog_GET.creq", "Windows_dialog_POST.creq"]);
    const batch = await Promise.all(exportedFiles.map(async file =>
      JSON.parse(await readFile(path.join(batchOutput, file), "utf8")),
    ));
    assert.deepEqual(batch.map(request => request.name).sort(), fixtures.map(fixture => fixture.name).sort());
    assert.deepEqual(batch.map(request => request.request.method).sort(), ["GET", "POST"]);

    await clickAction("close-all-requests");
    await waitFor(async () => (await titles()).length === 0, "imported requests closed after native dialog regression");
    log("PASS Windows native request open/save dialogs import and export the expected files");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
