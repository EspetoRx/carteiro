import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { createMacFileDialogs } from "./macos-file-dialogs.mjs";
import { createNativeMenuIO } from "../workspaces-test/platforms/native.mjs";
import { createMacSettingsAdapter } from "../settings-test/macos.mjs";

async function fixture(run) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "carteiro-mac-dialogs-"));
  try {
    const folderName = process.platform === "win32"
      ? "Folder with spaces 日本語 quoted"
      : 'Folder with spaces 日本語 "quoted"';
    const folder = path.join(directory, folderName);
    await mkdir(folder);
    const file = path.join(folder, "example.cwsk");
    await writeFile(file, "{}");
    await run({ directory: folder, file });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function panel({ failure, cleanupFailure, stale = false, focusPopup = false } = {}) {
  let visible = false;
  let nested = false;
  let failed = false;
  const scripts = [];
  const events = [];
  return {
    scripts, events,
    get visible() { return visible; },
    async trigger() { events.push("trigger"); visible = true; },
    async appleScript(script) {
      scripts.push(script);
      if (script.includes('if subrole of front window is "AXStandardWindow"')) {
        if (focusPopup) {
          focusPopup = false;
          events.push("blur-popup");
          return "waiting";
        }
        return "ready";
      }
      script = script.replace(/^\s*set dialogWindow to first window whose subrole is "AXStandardWindow"\s*/u, "")
        .replaceAll("dialogWindow", "front window").trim();
      if (script === "return exists sheet 1 of front window") return String(visible);
      if (script === "return exists sheet 1 of sheet 1 of front window") return String(nested);
      if (script.includes('keystroke "g"')) {
        events.push("go");
        nested = true;
      } else if (script.includes("set pathField")) {
        events.push("path");
        if (failure && !failed) { failed = true; throw failure; }
      } else if (script.includes("AXPopUpButton")) {
        events.push("directory");
        if (stale) {
          stale = false;
          throw Object.assign(new Error("Stale directory"), { stderr: "Invalid index. (-1719)" });
        }
        return "true";
      } else if (script.includes("return (value of filenameField")) {
        events.push("suggestion");
        return "true";
      } else if (script.includes("set filenameField")) {
        events.push("filename");
      } else if (script.includes("key code 53")) {
        events.push("cancel");
        if (cleanupFailure) throw cleanupFailure;
        if (nested) nested = false;
        else visible = false;
      } else if (script.includes("key code 36")) {
        if (nested) {
          nested = false;
          return "";
        }
        events.push("confirm");
        visible = false;
      }
      return "";
    },
  };
}

test("macOS Open, Save and folder panels share a verified lifecycle with safely quoted paths", async () => fixture(async ({ directory, file }) => {
  for (const kind of ["open", "save", "directory"]) {
    const runtime = panel({ stale: true });
    const target = kind === "directory" ? directory : file;
    assert.equal(await createMacFileDialogs(runtime).fileDialog(runtime.trigger, kind, target), true);
    assert.equal(runtime.visible, false);
    assert.deepEqual(runtime.events.filter(event => event !== "directory"), [
      "trigger", "go", "path", ...(kind === "save" ? ["filename"] : []), "confirm",
    ]);
    const navigation = runtime.scripts.find(script => script.includes("set pathField"));
    assert.ok(navigation.includes(JSON.stringify(kind === "save" ? directory : target)));
    assert.match(navigation, /if \(value of pathField as text\).*then error/);
    assert.ok(runtime.scripts.filter(script => !script.includes('then return "ready"')).every(script => !script.includes("front window")),
      "Auxiliary windows must not change the panel being inspected.");
    if (kind === "save") {
      assert.ok(runtime.scripts.find(script => script.includes("set filenameField")).includes('"example.cwsk"'));
      assert.ok(runtime.events.indexOf("directory") < runtime.events.indexOf("filename"));
    }
  }
}));

test("macOS cancellation works before navigation and after a verified Save destination", async () => fixture(async ({ file }) => {
  for (const kind of ["open", "save", "directory"]) {
    const runtime = panel();
    await createMacFileDialogs(runtime).fileDialog(runtime.trigger, kind, null);
    assert.deepEqual(runtime.events, ["trigger", "cancel"]);
    assert.equal(runtime.visible, false);
  }
  const runtime = panel();
  await createMacFileDialogs(runtime).fileDialog(runtime.trigger, "save", file,
    { suggestedName: "example.cwsk", cancel: true });
  assert.deepEqual(runtime.events, ["trigger", "suggestion", "go", "path", "directory", "filename", "cancel"]);
  assert.equal(runtime.visible, false);
}));

test("macOS panels dismiss nested navigation on error and retain original and cleanup diagnostics", async () => fixture(async ({ file }) => {
  const failure = new Error("Path entry failed");
  const runtime = panel({ failure });
  await assert.rejects(createMacFileDialogs(runtime).fileDialog(runtime.trigger, "open", file),
    error => error === failure);
  assert.equal(runtime.visible, false);
  assert.deepEqual(runtime.events, ["trigger", "go", "path", "cancel", "cancel"]);

  const cleanupFailure = new Error("Permission denied during cleanup");
  const broken = panel({ failure, cleanupFailure });
  await assert.rejects(createMacFileDialogs(broken).fileDialog(broken.trigger, "open", file),
    error => error instanceof AggregateError && error.errors[0] === failure && error.errors[1] === cleanupFailure);
}));

test("invalid macOS destinations fail before opening a dialog", async () => fixture(async ({ directory, file }) => {
  for (const [kind, target] of [["other", file], ["open", ""], ["open", "relative.cwsk"],
    ["open", directory], ["directory", file], ["open", path.join(directory, "missing")]]) {
    const runtime = panel();
    await assert.rejects(createMacFileDialogs(runtime).fileDialog(runtime.trigger, kind, target));
    assert.deepEqual(runtime.events, []);
  }
}));

test("workspace/environment native IO and certificate pickers delegate to the common macOS lifecycle", async () => fixture(async ({ file }) => {
  const runtime = panel();
  await createNativeMenuIO(runtime).fileDialog(runtime.trigger, "open", file);
  assert.deepEqual(runtime.events, ["trigger", "go", "path", "confirm"]);

  const certificate = panel();
  const nativeScript = certificate.appleScript.bind(certificate);
  certificate.appleScript = async script => {
    if (script.includes('"settings-ca-choose"')) {
      await certificate.trigger();
      return "clicked";
    }
    return nativeScript(script);
  };
  await createMacSettingsAdapter(certificate).chooseFile("settings-ca-choose", file);
  assert.deepEqual(certificate.events, ["trigger", "go", "path", "confirm"]);
}));

test("macOS picker triggers scope controls to the main window while retaining explicit search roots", async () => {
  const scripts = [];
  const runtime = { async appleScript(script) { scripts.push(script); return "clicked"; } };
  await createMacSettingsAdapter(runtime).click("git-clone-choose-parent");
  assert.match(scripts[0], /entire contents of \(first window whose subrole is "AXStandardWindow"\)/);
  await createMacSettingsAdapter(runtime, "testHeader").click("environment-action-import-environment");
  assert.match(scripts[1], /entire contents of testHeader/);
});

test("macOS dialog completion dismisses auxiliary focus windows without clearing application input", async () => {
  const runtime = panel({ focusPopup: true });
  await createMacFileDialogs(runtime).fileDialog(runtime.trigger, "open", null);
  assert.deepEqual(runtime.events, ["trigger", "cancel", "blur-popup"]);
  const focus = runtime.scripts.find(script => script.includes('then return "ready"'));
  assert.match(focus, /key code 48/);
  assert.doesNotMatch(focus, /key code 53/);
});

test("macOS native controls exclude file-browser rows and retain Save destination checks", async () => fixture(async ({ file }) => {
  const runtime = panel();
  await createMacFileDialogs(runtime).fileDialog(runtime.trigger, "save", file);
  const scripts = runtime.scripts.filter(script => script.includes("set pendingContainers"));
  assert.ok(scripts.length >= 2);
  for (const script of scripts) {
    assert.doesNotMatch(script, /entire contents/);
    assert.match(script, /"AXGroup", "AXSplitGroup", "AXToolbar"/);
    assert.doesNotMatch(script, /"AXScrollArea"|"AXOutline"|"AXRow"/);
  }
}));

test("macOS filename mismatches time out explicitly and close the panel", async t => fixture(async ({ file }) => {
  t.mock.timers.enable({ apis: ["Date"] });
  const runtime = panel();
  const appleScript = runtime.appleScript.bind(runtime);
  runtime.appleScript = async script => {
    if (script.includes("return (value of filenameField")) {
      t.mock.timers.tick(5_001);
      return "false";
    }
    return appleScript(script);
  };
  await assert.rejects(createMacFileDialogs(runtime).fileDialog(runtime.trigger, "save", file,
    { suggestedName: "expected.cwsk" }), /Timed out waiting for native Save panel suggesting expected.cwsk/);
  assert.deepEqual(runtime.events, ["trigger", "cancel"]);
  assert.equal(runtime.visible, false);
}));

test("macOS permission errors are not retried or converted to success", async () => fixture(async ({ file }) => {
  const failure = Object.assign(new Error("Automation denied"), { stderr: "Not authorized. (-1743)" });
  const runtime = panel({ failure });
  await assert.rejects(createMacFileDialogs(runtime).fileDialog(runtime.trigger, "open", file),
    error => error === failure);
  assert.equal(runtime.events.filter(event => event === "path").length, 1);
  assert.equal(runtime.visible, false);
}));
