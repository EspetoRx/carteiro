import assert from "node:assert/strict";
import { test } from "node:test";
import { createWindowsWindowAdapter } from "./windows-window.mjs";

function fixture(scale = 1) {
  const native = {
    pid: 1234,
    position: { x: 100 * scale, y: 50 * scale },
    size: { width: 1300 * scale, height: 850 * scale },
    innerSize: { width: 1300 * scale, height: 850 * scale },
    scale,
  };
  const calls = [];
  let viewportReads = 0;
  const adapter = createWindowsWindowAdapter(async (method, endpoint) => {
    calls.push(endpoint);
    if (endpoint === "/execute/async") return native;
    assert.equal(endpoint, "/execute/sync", "must not resize Edge's child WebView with /window/rect");
    viewportReads += 1;
    return viewportReads === 1
      ? { width: 1300, height: 850 }
      : { width: native.innerSize.width / scale, height: native.innerSize.height / scale };
  }, async (command, args) => {
    calls.push({ command, args });
    const value = key => Number(args[args.indexOf(`-${key}`) + 1]);
    native.position = { x: value("x"), y: value("y") };
    native.size = { width: value("width"), height: value("height") };
    native.innerSize = { ...native.size };
  });
  return { adapter, calls };
}

test("Windows window bounds use native metrics converted to logical pixels", async () => {
  const { adapter } = fixture(1.5);
  assert.deepEqual(await adapter.windowRect(), { x: 100, y: 50, width: 1300, height: 850 });
});

test("Windows resizing targets only the application PID and waits for the WebView at each DPI scale", async () => {
  for (const scale of [1, 1.25, 1.5, 2]) {
    const { adapter, calls } = fixture(scale);
    const rect = { x: 40, y: 80, width: 640, height: 600 };
    assert.deepEqual(await adapter.setWindowRect(rect), rect);
    const launch = calls.find(call => typeof call === "object");
    assert.equal(launch.command, "powershell.exe");
    for (const [key, expected] of Object.entries({
      ApplicationPid: 1234, x: 40 * scale, y: 80 * scale,
      width: 640 * scale, height: 600 * scale,
    })) {
      assert.equal(Number(launch.args[launch.args.indexOf(`-${key}`) + 1]), expected);
    }
    assert.equal(calls.filter(call => call === "/execute/sync").length, 2);
  }
});

test("partial Windows bounds preserve the native position and remaining dimensions", async () => {
  const { adapter } = fixture();
  assert.deepEqual(await adapter.setWindowRect({ width: 640 }), {
    x: 100, y: 50, width: 640, height: 850,
  });
});

test("native window read and resize failures propagate instead of falling back to WebView resizing", async () => {
  const readFailure = createWindowsWindowAdapter(async () => ({ error: "native permission denied" }));
  await assert.rejects(readFailure.windowRect(), /Cannot read native desktop window: native permission denied/);
  const resizeFailure = createWindowsWindowAdapter(async () => ({
    pid: 1234, position: { x: 0, y: 0 },
    size: { width: 1300, height: 850 }, scale: 1,
  }), async () => { throw new Error("SetWindowPos failed"); });
  await assert.rejects(resizeFailure.setWindowRect({ width: 640 }), /SetWindowPos failed/);
});
