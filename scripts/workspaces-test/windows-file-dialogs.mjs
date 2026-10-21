import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { createDesktop } from "../about-test/about.test.mjs";
import { waitFor } from "../about-test/shared.mjs";
import { createWorkspaceAdapter } from "./scenario.mjs";
import { createWorkspaceFixtures } from "./fixtures.mjs";

if (process.platform !== "win32") {
  throw new Error("The isolated native workspace file-dialog test is Windows-only.");
}

const runtime = await createDesktop({ isolated: true });
const adapter = createWorkspaceAdapter(runtime);
const fixtures = await createWorkspaceFixtures();

try {
  const before = await adapter.snapshot();
  await adapter.importFile(() => adapter.act("import-workspace", "header"), null);
  assert.deepEqual(await adapter.snapshot(), before, "Cancelling the native import dialog preserves workspaces");

  const name = "Windows native workspace dialog fixture";
  const input = await fixtures.importFile(name);
  await adapter.importFile(() => adapter.act("import-workspace", "header"), input);
  await waitFor(async () => {
    const current = await adapter.snapshot();
    return current.workspaces.some(workspace => workspace.name === name && workspace.id === current.activeId);
  }, "workspace imported from the native Windows file dialog");
  await adapter.modal("save-choice-modal");
  await adapter.autoSavePrompt();

  const imported = (await adapter.snapshot()).workspaces.find(workspace => workspace.name === name);
  assert.ok(imported, "Imported workspace is present after selecting its native file");

  const filesBeforeCancelledExport = await readdir(fixtures.directory);
  await adapter.exportFile(() => adapter.act("export-workspace", "header"), null);
  assert.deepEqual(await readdir(fixtures.directory), filesBeforeCancelledExport,
    "Cancelling the native export dialog creates no file");

  const output = fixtures.output("windows-native-workspace-export");
  await adapter.exportFile(() => adapter.act("export-workspace", "header"), output);
  await waitFor(async () => {
    try { return (await readFile(output, "utf8")).length > 0; }
    catch (error) { if (error.code === "ENOENT") return false; throw error; }
  }, "workspace exported through the native Windows file dialog");
  const exported = JSON.parse(await readFile(output, "utf8"));
  assert.equal(exported.name, name);
  assert.deepEqual(exported.environments, imported.environments);
  assert.ok(Array.isArray(exported.requests) && Array.isArray(exported.folders));
  console.log("PASS Windows native workspace open/save dialogs import and export the expected file");
} finally {
  try { await adapter.dispose?.(); }
  finally {
    try { await runtime.dispose(); }
    finally { await fixtures.dispose(); }
  }
}
