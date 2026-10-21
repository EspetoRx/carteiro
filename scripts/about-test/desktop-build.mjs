import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isolatedDesktopWindowConfig } from "./platform.mjs";
import { run } from "./shared.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));

export async function buildDesktopBinary({ isolated = false, linuxTestDataDirectory } = {}) {
  const config = JSON.parse(await readFile(path.join(root, "src-tauri/tauri.conf.json"), "utf8"));
  await run(process.execPath, [
    path.join(root, "node_modules/@tauri-apps/cli/tauri.js"),
    "build", "--debug", "--no-bundle",
    ...(isolated ? ["--config", JSON.stringify({
      app: {
        windows: config.app.windows.map(window => isolatedDesktopWindowConfig(
          window, process.platform, linuxTestDataDirectory,
        )),
      },
    })] : []),
  ], { cwd: root });

  const binary = path.join(
    root, "src-tauri", "target", "debug",
    process.platform === "win32" ? "carteiro.exe" : "carteiro",
  );
  await access(binary);
  return binary;
}
