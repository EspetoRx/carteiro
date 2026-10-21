import assert from "node:assert/strict";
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
