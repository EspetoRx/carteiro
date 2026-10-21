import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { waitFor } from "../about-test/shared.mjs";

export async function findDownloadFile(name, directory = new URL("../../docs/", import.meta.url)) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = new URL(`${encodeURIComponent(entry.name)}${entry.isDirectory() ? "/" : ""}`, directory);
    if (entry.isDirectory()) {
      const nestedFile = await findDownloadFile(name, file);
      if (nestedFile) return nestedFile;
    } else if (entry.name === name) {
      return file;
    }
  }
  return undefined;
}

export function chooseDownloadAction(draw = randomInt) {
  return ["download", "open"][draw(2)];
}

export async function exerciseDownloadables(adapter, {
  action = "random", all = false, log = console.log, draw = randomInt,
} = {}) {
  await adapter.visit();
  const files = await adapter.files();
  assert.ok(files.length, "Downloadables must list files.");
  assert.equal(new Set(files.map(file => file.name)).size, files.length, "Downloadable filenames must be unique.");
  for (const file of files) {
    if (/\.(creq|cwsk|cenv|cflow|cflw)$/.test(file.name)) {
      assert.ok(file.open, `Importable file must offer Open copy: ${file.name}`);
    } else if (file.name.endsWith(".md")) {
      assert.equal(file.open, false, `Markdown must remain download-only: ${file.name}`);
    }
  }
  const selectedAction = action === "random" ? chooseDownloadAction(draw) : action;
  assert.ok(["download", "open", "both"].includes(selectedAction), `Unsupported Downloadables action: ${selectedAction}`);
  const eligible = selectedAction === "open" ? files.filter(file => file.open) : files;
  assert.ok(eligible.length, `No files support ${selectedAction}.`);
  const selected = all ? eligible : [eligible[draw(eligible.length)]];
  log(`Downloadables: action=${selectedAction}, files=${selected.map(file => file.name).join(", ")}`);
  let returnToCatalog = false;
  for (const file of selected) {
    if (returnToCatalog) await adapter.visit();
    returnToCatalog = false;
    const sourceUrl = await findDownloadFile(file.name);
    assert.ok(sourceUrl, `Downloadable file not found: ${file.name}`);
    const source = await readFile(sourceUrl, "utf8");
    if (selectedAction === "download" || selectedAction === "both") {
      const before = await adapter.state();
      await adapter.cancelDownload(file.name);
      assert.deepEqual(await adapter.state(), before, "Cancel must not import data or change tabs.");
      const saved = await adapter.saveDownload(file.name);
      assert.equal(saved, source, `Saved contents differ: ${file.name}`);
      assert.deepEqual(await adapter.state(), before, "Downloading must not import data or change tabs.");
      log(`PASS download ${file.name}: cancel + save + exact file contents`);
    }
    if ((selectedAction === "open" || selectedAction === "both") && file.open) {
      const parsed = JSON.parse(source);
      const before = await adapter.state();
      await adapter.openCopy(file.name);
      let after;
      await waitFor(async () => {
        await adapter.resolveImportConflict();
        after = await adapter.state();
        return adapter.imported(file.name, parsed, before, after);
      }, `imported copy of ${file.name}`, adapter.importTimeout ?? 30_000);
      await adapter.assertImported(file.name, parsed, before, after);
      returnToCatalog = true;
      log(`PASS open copy ${file.name}: imported into application memory and visible in UI`);
    } else if (selectedAction === "both" && !file.open) {
      log(`INFO ${file.name}: download-only; Open copy is not offered.`);
    }
  }
}
