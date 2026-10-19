import { access, readFile, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { homedir } from "node:os";
import { chromium } from "playwright";
import { createServer as createViteServer } from "vite";
import { backdropPoint, choosePaths, exerciseAbout, run, selectors } from "./shared.mjs";
import {
  aboutShortcutForPlatform,
  desktopAdapterKind,
  isolatedDesktopWindowConfig,
} from "./platform.mjs";
import { createMacDesktop } from "./macos.mjs";
import { createDesktopDriver } from "./webdriver.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
let isolatedMacDesktopBinary;
const options = { target: "both", runs: 1 };
const allowed = {
  target: ["both", "web", "desktop"],
  open: ["shortcut", "menu"],
  close: ["x", "close", "backdrop"],
};

function readOptions() {
  for (const arg of process.argv.slice(2)) {
    const match = /^--(target|open|close|runs)=(.+)$/.exec(arg);
    if (!match) throw new Error(`Unknown argument: ${arg}. Use --target=both|web|desktop, --open=menu|shortcut, --close=x|close|backdrop, --runs=N.`);
    const [, key, value] = match;
    if (key === "runs") {
      if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
        throw new Error("--runs must be a positive safe integer.");
      }
      options.runs = Number(value);
    } else {
      if (!allowed[key].includes(value)) throw new Error(`Invalid --${key}: ${value}`);
      options[key] = value;
    }
  }
}

async function freePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

export async function createWeb() {
  const vite = await createViteServer({
    root,
    server: { host: "127.0.0.1", port: await freePort(), open: false },
  });
  let browser;
  try {
    await vite.listen();
    browser = await chromium.launch();
    const page = await browser.newPage({ locale: "en-US" });
    await page.goto(vite.resolvedUrls.local[0]);
    await page.locator(selectors.menu).waitFor({ state: "visible" });
    await page.locator(".app-loading-backdrop").waitFor({ state: "hidden" });
    return {
      page,
      async click(name) {
        await page.locator(selectors[name]).click(
          name === "backdrop" ? { position: backdropPoint } : {},
        );
      },
      async shortcut() {
        await page.keyboard.press(aboutShortcutForPlatform(process.platform));
      },
      async assertOpen() {
        const dialog = page.getByRole("dialog", { name: "About Carteiro", exact: true });
        await dialog.waitFor({ state: "visible" });
        await dialog.getByRole("heading", { name: "About Carteiro", exact: true }).waitFor();
      },
      async assertClosed() {
        await page.locator(selectors.dialog).waitFor({ state: "detached" });
      },
      async dispose() {
        try { await browser.close(); }
        finally { await vite.close(); }
      },
    };
  } catch (error) {
    try { await browser?.close(); }
    finally { await vite.close(); }
    throw error;
  }
}

export async function createDesktop({ isolated = false } = {}) {
  const adapterKind = desktopAdapterKind(process.platform);
  let isolatedProfileDirectories = [];
  const linuxTestDataDirectory = isolated && process.platform === "linux"
    ? `carteiro-test-${randomUUID()}`
    : undefined;
  let binary = process.env.CARTEIRO_DESKTOP_BINARY;
  if (isolated && binary && process.env.CARTEIRO_DESKTOP_ISOLATED !== "1") {
    const profileDescription = process.platform === "linux" ? "an isolated test binary" : "an incognito test binary";
    throw new Error(`Isolated desktop scenarios require ${profileDescription}. Omit CARTEIRO_DESKTOP_BINARY to build one, or confirm a test binary with CARTEIRO_DESKTOP_ISOLATED=1.`);
  }
  try {
    if (!binary) {
      if (process.platform === "darwin" && isolated && isolatedMacDesktopBinary) {
        try {
          await access(isolatedMacDesktopBinary);
          binary = isolatedMacDesktopBinary;
        } catch (error) {
          if (error.code !== "ENOENT") throw error;
          isolatedMacDesktopBinary = undefined;
        }
      }
      if (!binary) {
        const config = JSON.parse(await readFile(path.join(root, "src-tauri/tauri.conf.json"), "utf8"));
        if (linuxTestDataDirectory) {
          const dataHome = process.env.XDG_DATA_HOME ?? path.join(homedir(), ".local", "share");
          isolatedProfileDirectories = config.app.windows.map(window =>
            path.join(dataHome, config.identifier, window.label ?? "main", linuxTestDataDirectory),
          );
        }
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
        binary = path.join(
          root, "src-tauri", "target", "debug",
          process.platform === "win32" ? "carteiro.exe" : "carteiro",
        );
        if (process.platform === "darwin" && isolated) isolatedMacDesktopBinary = binary;
      }
    }
    binary = path.resolve(binary);
    await access(binary);
    if (adapterKind === "macos") return createMacDesktop(binary);
    const driverPort = await freePort();
    let nativePort = await freePort();
    while (nativePort === driverPort) nativePort = await freePort();
    const adapter = await createDesktopDriver(binary, driverPort, nativePort);
    if (!isolatedProfileDirectories.length) return adapter;
    return {
      ...adapter,
      async dispose() {
        try { await adapter.dispose(); }
        finally {
          await Promise.all(isolatedProfileDirectories.map(directory =>
            rm(directory, { recursive: true, force: true }),
          ));
        }
      },
    };
  } catch (error) {
    if (isolatedProfileDirectories.length) {
      await Promise.all(isolatedProfileDirectories.map(directory =>
        rm(directory, { recursive: true, force: true }),
      ));
    }
    throw error;
  }
}

async function main() {
  readOptions();
  for (const target of options.target === "both" ? ["web", "desktop"] : [options.target]) {
    console.log(`\n[${target}] Starting About modal test on ${process.platform}`);
    const windowsDesktop = target === "desktop" && process.platform === "win32";
    if (windowsDesktop) console.log("[desktop] SKIP About shortcut: Windows WebDriver cannot trigger the native F2 accelerator; using the App Header menu.");
    const adapter = await (target === "web" ? createWeb() : createDesktop());
    try {
      for (let i = 1; i <= options.runs; i++) {
        const paths = choosePaths(windowsDesktop ? { ...options, open: "menu" } : options);
        console.log(`[${target}] Run ${i}/${options.runs}: open=${paths.open}, close=${paths.close}`);
        await exerciseAbout(adapter, paths);
        console.log(`[${target}] PASS: About opened and closed (${paths.open} / ${paths.close}).`);
      }
      console.log(`[${target}] Required footer Close check: open=menu, close=close`);
      await exerciseAbout(adapter, { open: "menu", close: "close" });
      console.log(`[${target}] PASS: About closed using the footer Close button.`);
    } finally {
      await adapter.dispose();
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
