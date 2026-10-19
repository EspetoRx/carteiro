import { fileURLToPath } from "node:url";
import { run, waitFor } from "./shared.mjs";

export function createWindowsWindowAdapter(command, runCommand = run) {
  async function metrics() {
    const result = await command("POST", "/execute/async", {
      script: `
        const done = arguments[arguments.length - 1];
        const invoke = window.__TAURI_INTERNALS__.invoke;
        Promise.all([
          invoke("get_process_id"),
          invoke("plugin:window|outer_position", { label: "main" }),
          invoke("plugin:window|outer_size", { label: "main" }),
          invoke("plugin:window|inner_size", { label: "main" }),
          invoke("plugin:window|scale_factor", { label: "main" }),
        ]).then(([pid, position, size, innerSize, scale]) =>
          done({ pid, position, size, innerSize, scale }),
          error => done({ error: String(error) }));
      `,
      args: [],
    });
    if (result.error) throw new Error(`Cannot read native desktop window: ${result.error}`);
    return result;
  }

  async function windowRect() {
    const { position, size, scale } = await metrics();
    return {
      x: Math.round(position.x / scale),
      y: Math.round(position.y / scale),
      width: Math.round(size.width / scale),
      height: Math.round(size.height / scale),
    };
  }

  async function setWindowRect(rect) {
    const { pid, scale } = await metrics();
    const requested = { ...await windowRect(), ...rect };
    await runCommand("powershell.exe", [
      "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
      "-File", fileURLToPath(new URL("./windows-window.ps1", import.meta.url)),
      "-ApplicationPid", String(pid),
      ...Object.entries(requested).flatMap(([key, value]) => [
        `-${key}`, String(Math.round(value * scale)),
      ]),
    ]);
    await waitFor(async () => {
      const native = await metrics();
      const viewport = await command("POST", "/execute/sync", {
        script: "return {width: innerWidth, height: innerHeight}",
        args: [],
      });
      return Math.abs(native.position.x / native.scale - requested.x) <= 1 &&
        Math.abs(native.position.y / native.scale - requested.y) <= 1 &&
        Math.abs(native.size.width / native.scale - requested.width) <= 1 &&
        Math.abs(native.size.height / native.scale - requested.height) <= 1 &&
        Math.abs(viewport.width - native.innerSize.width / native.scale) <= 1 &&
        Math.abs(viewport.height - native.innerSize.height / native.scale) <= 1;
    }, "Windows native window and WebView to reach the requested size");
    return windowRect();
  }

  return { windowRect, setWindowRect };
}
