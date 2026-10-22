import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { createLinuxDesktopFileDialogIO } from "./wsl-file-dialogs.mjs";
import { isWsl } from "./platform.mjs";

test("WSL detection distinguishes Linux native from WSL", () => {
  assert.equal(isWsl({ platform: "linux", release: "6.8.0-generic", distroName: "" }), false);
  assert.equal(isWsl({ platform: "linux", release: "6.8.0-generic", distroName: "Ubuntu" }), true);
  assert.equal(isWsl({ platform: "linux", release: "6.8.0-microsoft-standard-WSL2", distroName: "" }), true);
  assert.equal(isWsl({ platform: "win32", release: "microsoft", distroName: "Ubuntu" }), false);
});

test("WSL confirms only the focused application dialog; Linux native keeps its AT-SPI default action", async () => {
  for (const [release, expectedOperation] of [
    ["6.8.0-microsoft-standard-WSL2", "accept-focused-window"],
    ["6.8.0-generic", "accept"],
  ]) {
    let visible = false;
    let confirmations = 0;
    const calls = [];
    const runtime = { command: async () => 1234 };
    const run = async (tool, args) => {
      calls.push([tool, args]);
      if (tool === "xdotool" && args[0] === "search") {
        return { stdout: visible ? "100\n200\n" : "100\n" };
      }
      if (tool === "xdotool" && args[0] === "getwindowfocus") return { stdout: "200\n" };
      if (tool === "xdotool" && args[0] === "key") {
        assert.deepEqual(args, ["key", "--clearmodifiers", "Return"]);
        confirmations++;
        if (confirmations === (expectedOperation === "accept-focused-window" ? 2 : 1)) visible = false;
      }
      if (tool === "xprop" && args[0] === "-id") {
        return { stdout: args[1] === "200" ? "_NET_WM_WINDOW_TYPE_DIALOG" : "_NET_WM_WINDOW_TYPE_NORMAL" };
      }
      if (tool.endsWith("python3") && args[1] === "accept") visible = false;
      return { stdout: "" };
    };
    const io = createLinuxDesktopFileDialogIO(runtime, run, { platform: "linux", release, distroName: "" });
    await io.fileDialog(async () => { visible = true; }, "open", import.meta.filename);
    if (expectedOperation === "accept-focused-window") {
      const activations = calls.filter(([tool, args]) => tool === "xdotool" && args[0] === "windowactivate");
      assert.deepEqual(activations.map(([, args]) => args[2]), ["200", "200"]);
      assert.equal(calls.filter(([tool, args]) => tool === "xdotool" && args[0] === "key").length, 2);
    } else {
      assert.ok(calls.some(([tool, args]) => tool.endsWith("python3") && args[1] === expectedOperation));
    }
  }
});

test("WSL falls back to the PID-scoped AT-SPI action when X11 reports no focused window", async () => {
  let visible = false;
  const calls = [];
  const runtime = { command: async () => 1234 };
  const run = async (tool, args) => {
    calls.push([tool, args]);
    if (tool === "xdotool" && args[0] === "search") {
      return { stdout: visible ? "100\n200\n" : "100\n" };
    }
    if (tool === "xdotool" && args[0] === "getwindowfocus") {
      throw Object.assign(new Error("no focused window"), { code: 1 });
    }
    if (tool === "xprop" && args[0] === "-id") {
      return { stdout: args[1] === "200" ? "_NET_WM_WINDOW_TYPE_DIALOG" : "_NET_WM_WINDOW_TYPE_NORMAL" };
    }
    if (tool.endsWith("python3") && args[1] === "accept") visible = false;
    return { stdout: "" };
  };
  const io = createLinuxDesktopFileDialogIO(runtime, run, {
    platform: "linux", release: "6.8.0-microsoft-standard-WSL2", distroName: "",
  });

  await io.fileDialog(async () => { visible = true; }, "open", import.meta.filename);

  assert.equal(visible, false);
  assert.ok(calls.some(([tool, args]) =>
    tool.endsWith("python3") && args[1] === "accept" && args[2] === "1234" && args[3] === "open"));
  assert.ok(!calls.some(([tool, args]) => tool === "xdotool" && args[0] === "key"),
    "Return must not be sent when focus could not be verified.");
});

test("WSL accepts a dialog already closed by window activation and still verifies the saved file", async () => {
  let visible = false;
  let selectedPath;
  const calls = [];
  const runtime = { command: async () => 1234 };
  const run = async (tool, args) => {
    calls.push([tool, args]);
    if (tool === "xdotool" && args[0] === "search") {
      return { stdout: visible ? "100\n200\n" : "100\n" };
    }
    if (tool === "xdotool" && args[0] === "windowactivate") {
      visible = false;
      await writeFile(selectedPath, "saved");
    }
    if (tool === "xdotool" && args[0] === "getwindowfocus") {
      throw Object.assign(new Error("no focused window"), { code: 1 });
    }
    if (tool === "xprop" && args[0] === "-id") {
      return { stdout: args[1] === "200" ? "_NET_WM_WINDOW_TYPE_DIALOG" : "_NET_WM_WINDOW_TYPE_NORMAL" };
    }
    if (tool.endsWith("python3") && args[1] === "path") selectedPath = args[3];
    if (tool.endsWith("python3") && args[1] === "accept") visible = false;
    return { stdout: "" };
  };
  const io = createLinuxDesktopFileDialogIO(runtime, run, {
    platform: "linux", release: "6.8.0-microsoft-standard-WSL2", distroName: "",
  });
  const directory = await mkdtemp(path.join(tmpdir(), "carteiro-wsl-save-"));
  try {
    const output = path.join(directory, "saved.creq");
    await io.fileDialog(async () => { visible = true; }, "save", output);
    assert.equal(await readFile(output, "utf8"), "saved");
    assert.ok(!calls.some(([tool, args]) =>
      tool.endsWith("python3") && args[1] === "accept"),
    "A closed dialog must not be acted on a second time.");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("WSL does not retry confirmation when X11 still lists a window after the dialog closes", async () => {
  let visible = false;
  let accepted = false;
  let ownershipChecksAfterAccept = 0;
  let confirmations = 0;
  const calls = [];
  const runtime = { command: async () => 1234 };
  const run = async (tool, args) => {
    calls.push([tool, args]);
    if (tool === "xdotool" && args[0] === "search") {
      return { stdout: visible ? "100\n200\n" : "100\n" };
    }
    if (tool === "xdotool" && args[0] === "getwindowfocus") return { stdout: "200\n" };
    if (tool === "xdotool" && args[0] === "key") {
      confirmations++;
      accepted = true;
    }
    if (tool === "xprop" && args[0] === "-id") {
      if (args[1] === "200" && accepted) {
        ownershipChecksAfterAccept++;
        if (ownershipChecksAfterAccept > 1) {
          visible = false;
          return { stdout: "_NET_WM_WINDOW_TYPE_NORMAL" };
        }
      }
      return { stdout: args[1] === "200" ? "_NET_WM_WINDOW_TYPE_DIALOG" : "_NET_WM_WINDOW_TYPE_NORMAL" };
    }
    return { stdout: "" };
  };
  const io = createLinuxDesktopFileDialogIO(runtime, run, {
    platform: "linux", release: "6.8.0-microsoft-standard-WSL2", distroName: "",
  });

  await io.fileDialog(async () => { visible = true; }, "open", import.meta.filename);

  assert.equal(confirmations, 1);
  assert.equal(calls.filter(([tool, args]) =>
    tool === "xdotool" && args[0] === "windowactivate").length, 1);
});
