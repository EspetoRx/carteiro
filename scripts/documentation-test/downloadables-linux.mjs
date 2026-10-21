import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createLinuxDesktopFileDialogIO } from "../about-test/wsl-file-dialogs.mjs";
import { clickWebDriverSelector } from "../about-test/webdriver-interactions.mjs";
import { createWindowsDownloadablesAdapter } from "./downloadables-windows.mjs";

export function createLinuxDownloadablesAdapter(runtime) {
  // DOM inspection and Open copy are shared; only the native picker differs.
  const common = createWindowsDownloadablesAdapter(runtime);
  const native = createLinuxDesktopFileDialogIO(runtime);
  async function download(name, cancel) {
    const directory = await mkdtemp(path.join(tmpdir(), "carteiro-linux-download-"));
    try {
      const output = path.join(directory, name);
      await native.fileDialog(() => clickWebDriverSelector(runtime.command,
        `.docs-download-card[data-download-file=${JSON.stringify(name)}] .docs-download-card__actions > button:first-child`),
      "save", cancel ? null : output);
      if (cancel) {
        assert.deepEqual(await readdir(directory), [], "Cancelling a Linux download must not write a file.");
        return;
      }
      assert.deepEqual(await readdir(directory), [name], "Linux download must use the exact selected filename.");
      return await readFile(output, "utf8");
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }
  return {
    ...common,
    cancelDownload: name => download(name, true),
    saveDownload: name => download(name, false),
  };
}
