import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createDesktop } from "../about-test/about.test.mjs";
import { waitFor } from "../about-test/shared.mjs";
import { createEnvironmentAdapter } from "./scenario.mjs";
import { createEnvironmentFixtures } from "./fixtures.mjs";

if (process.platform !== "win32") {
  throw new Error("The isolated native environment file-dialog test is Windows-only.");
}

const runtime = await createDesktop({ isolated: true });
const adapter = createEnvironmentAdapter(runtime);
const fixtures = await createEnvironmentFixtures();

try {
  const input = await fixtures.importFile("Windows native dialog fixture");
  const before = await adapter.snapshot();
  await adapter.importFile(() => adapter.act("import-environment", "header"), input);
  await adapter.modal("file-autosave-dialog");
  await adapter.modalButton("file-autosave-dialog", "cancel");
  await waitFor(async () => (await adapter.snapshot()).environments.length === before.environments.length + 1,
    "environment imported from the native Windows file dialog");
  const imported = (await adapter.snapshot()).environments.find(environment =>
    environment.name === "Windows native dialog fixture");
  assert.ok(imported, "Imported environment is visible after native dialog selection");

  const output = fixtures.output();
  await adapter.exportFile(() => adapter.act("export-active-environment", "header"), output);
  const exported = JSON.parse(await readFile(output, "utf8"));
  assert.equal(exported.name, "Windows native dialog fixture");
  assert.deepEqual(exported.variables, [
    { key: "baseUrl", value: "https://example.invalid/environment-fixture", enabled: true, show: true },
    { key: "disabled", value: "synthetic-only", enabled: false, show: true },
    { key: "empty", value: "", enabled: true, show: true },
  ]);
  console.log("PASS Windows native environment open/save dialogs import and export the expected file");
} finally {
  try { await adapter.dispose?.(); }
  finally {
    try { await runtime.dispose(); }
    finally { await fixtures.dispose(); }
  }
}
