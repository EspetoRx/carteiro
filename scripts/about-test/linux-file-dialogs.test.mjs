import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { assertLinuxDialogTools, createLinuxFileDialogIO } from "./linux-file-dialogs.mjs";

function fixture({ kind = "open", rejectPath = false, ignoreEscape = false } = {}) {
  let visible = false;
  let selectedPath;
  const calls = [];
  let returns = 0;
  const runtime = { command: async () => 1234 };
  const run = async (tool, args) => {
    calls.push([tool, args]);
    if (tool.endsWith("python3")) {
      if (args[1] === "path") {
        if (rejectPath) throw new Error("GTK path differs");
        selectedPath = args[3];
      }
      if (args[1] === "cancel") visible = false;
      if (args[1] === "accept" && (kind !== "directory" || ++returns === 2)) {
        if (kind === "save") await writeFile(selectedPath, "saved at exact path");
        visible = false;
      }
      return { stdout: "ok" };
    }
    if (tool === "xprop") return { stdout: args[1] === "200" ? "_NET_WM_WINDOW_TYPE_DIALOG" : "_NET_WM_WINDOW_TYPE_NORMAL" };
    if (args[0] === "search") {
      assert.deepEqual(args, ["search", "--onlyvisible", "--pid", "1234"]);
      return { stdout: visible ? "100\n200\n" : "100\n" };
    }
    if (args[0] === "getwindowfocus") return { stdout: "200\n" };
    if (args[0] === "key" && args.includes("Escape") && !ignoreEscape) visible = false;
    return { stdout: "" };
  };
  return {
    io: createLinuxFileDialogIO(runtime, run), calls,
    trigger: async () => { visible = true; },
    visible: () => visible,
  };
}

test("Linux dialogs preserve Unicode paths, validate the selected save path and scope input to the test PID", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "carteiro-dialog-unit-"));
  try {
    const input = path.join(directory, "arquivo 日本語 com espaços.creq");
    const output = path.join(directory, "salvo 日本語.creq");
    const folder = path.join(directory, "pasta 日本語");
    await writeFile(input, "fixture");
    await mkdir(folder);
    for (const [kind, file] of [["open", input], ["save", output], ["directory", folder]]) {
      const f = fixture({ kind });
      await f.io.fileDialog(f.trigger, kind, file);
      assert.equal(f.visible(), false);
      const pathEntry = f.calls.find(([tool, args]) => tool.endsWith("python3") && args[1] === "path");
      assert.equal(pathEntry[1][3], file);
      assert.ok(!f.calls.some(([tool, args]) => tool === "xdotool" && args[0] === "type"),
        "Unicode paths must not go through lossy keyboard typing.");
    }
    assert.equal(await readFile(output, "utf8"), "saved at exact path");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("Linux dialog cancellation does not enter a path or confirm a selection", async () => {
  for (const kind of ["open", "save", "directory"]) {
    const f = fixture({ kind });
    await f.io.fileDialog(f.trigger, kind, null);
    assert.equal(f.visible(), false);
    assert.ok(!f.calls.some(([tool, args]) => tool.endsWith("python3") && args[1] === "path"));
    assert.ok(!f.calls.some(([tool, args]) => tool.endsWith("python3") && args[1] === "accept"));
    assert.equal(f.calls.filter(([tool, args]) => tool.endsWith("python3") && args[1] === "cancel").length, 1);
  }
});

test("Linux dialog close uses a focused Escape key instead of destroying the X11 window", async () => {
  const f = fixture();
  await f.io.fileDialog(f.trigger, "open", null, { dismissMethod: "close" });

  const activation = f.calls.find(([tool, args]) => tool === "xdotool" &&
    args[0] === "windowactivate");
  const focus = f.calls.find(([tool, args]) => tool === "xdotool" &&
    args[0] === "getwindowfocus");
  const escape = f.calls.find(([tool, args]) => tool === "xdotool" &&
    args[0] === "key" && args.includes("Escape"));
  assert.ok(activation);
  assert.ok(focus);
  assert.ok(escape);
  assert.ok(!f.calls.some(([tool, args]) => tool === "xdotool" &&
    args[0] === "windowclose"));
  assert.equal(f.visible(), false);
});

test("Linux dialog close falls back to its accessible cancel action when Escape is ignored", async () => {
  const f = fixture({ ignoreEscape: true });
  await f.io.fileDialog(f.trigger, "open", null, { dismissMethod: "close" });

  assert.ok(f.calls.some(([tool, args]) => tool.endsWith("python3") && args[1] === "cancel"));
  assert.equal(f.visible(), false);
});

test("Linux dialog invalid paths and unsupported operations fail before triggering a picker", async () => {
  const f = fixture();
  for (const [kind, file, message] of [["unknown", null, /Unsupported/], ["open", "relative.creq", /absolute path/]]) {
    await assert.rejects(f.io.fileDialog(f.trigger, kind, file), message);
    assert.equal(f.visible(), false);
  }
});

test("Linux accessibility path errors dismiss only the owned dialog and propagate the failure", async () => {
  const f = fixture({ rejectPath: true });
  await assert.rejects(f.io.fileDialog(f.trigger, "open", import.meta.filename), /GTK path differs/);
  assert.equal(f.visible(), false);
});

test("Linux dialogs use PID-scoped accessibility, never global keyboard or coordinate input", async () => {
  const f = fixture();
  await f.io.fileDialog(f.trigger, "open", import.meta.filename);
  for (const [tool, args] of f.calls) {
    if (tool === "xdotool") assert.ok(["search", "--version"].includes(args[0]));
    if (tool.endsWith("python3") && args[1] !== "check") assert.equal(args[2], "1234");
  }
});

test("Linux dialog prerequisites report missing X11 and AT-SPI tools explicitly", {
  skip: process.platform !== "linux",
}, async () => {
  await assert.rejects(assertLinuxDialogTools(async tool => {
    if (tool === "xdotool") throw Object.assign(new Error("missing"), { code: "ENOENT" });
  }), /sudo apt install xdotool x11-utils/);
  await assert.rejects(assertLinuxDialogTools(async tool => {
    if (tool.endsWith("python3")) throw new Error("No module named gi");
  }), /python3-gi gir1.2-atspi-2.0/);
});
