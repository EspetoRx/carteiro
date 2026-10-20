import { randomInt } from "node:crypto";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

export const selectors = {
  menu: '.app-header button[aria-label="Carteiro application menu"]',
  quit: '.app-header .app-brand-menu [data-menu-action="quit"]',
  windowMinimize: ".app-header .window-control-minimize",
  windowMaximize: ".app-header .window-control-maximize",
  windowClose: ".app-header .window-control-close",
  dragRegion: ".app-header .titlebar-drag-region",
  brandMenu: ".app-header .brand-menu-trigger",
  about: ".app-header .app-brand-menu .dropdown-item.history-entry",
  dialog: '.about-dialog[role="dialog"]',
  x: ".about-dialog .base-modal-close",
  close: ".about-dialog .save-choice-actions .about-action",
  backdrop: ".about-overlay",
};

export const backdropPoint = { x: 12, y: 100 };

export function choosePaths(options, draw = randomInt) {
  return {
    open: options.open ?? ["shortcut", "menu"][draw(2)],
    close: options.close ?? ["x", "close", "backdrop"][draw(3)],
  };
}

export async function waitFor(check, description, timeout = 15_000, interval = 100) {
  if (!Number.isFinite(interval) || interval <= 0) {
    throw new Error("Polling interval must be a positive finite number.");
  }
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const attemptStarted = Date.now();
    if (await check()) return;
    const remaining = deadline - Date.now();
    const untilNextAttempt = interval - (Date.now() - attemptStarted);
    if (remaining > 0 && untilNextAttempt > 0) {
      await delay(Math.min(untilNextAttempt, remaining));
    }
  }
  throw new Error(`Timed out waiting for ${description}.`);
}

export function start(command, args, options = {}) {
  const child = spawn(command, args, {
    stdio: "inherit",
    detached: process.platform !== "win32",
    ...options,
  });
  const exited = new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code, signal) => resolve({ code, signal }));
  });
  // Keep spawn errors observed even before the caller starts awaiting readiness.
  exited.catch(() => {});
  return { child, exited };
}

export async function run(command, args, options) {
  const { code, signal } = await start(command, args, options).exited;
  if (code !== 0) throw new Error(`${command} failed (${signal ?? code}).`);
}

export async function stop(launched) {
  if (!launched?.child.pid) return;
  if (process.platform === "win32") {
    if (launched.child.exitCode !== null || launched.child.signalCode !== null) return;
    await run("taskkill", ["/PID", String(launched.child.pid), "/T", "/F"]);
  } else {
    try {
      process.kill(-launched.child.pid, "SIGTERM");
    } catch (error) {
      if (error.code !== "ESRCH") throw error;
      return;
    }
  }
  await Promise.race([
    launched.exited,
    delay(5_000, undefined, { ref: false }).then(() => {
      if (launched.child.exitCode === null && launched.child.signalCode === null) {
        if (process.platform === "win32") launched.child.kill("SIGKILL");
        else process.kill(-launched.child.pid, "SIGKILL");
      }
    }),
  ]);
}

export async function exerciseAbout(adapter, paths) {
  await adapter.assertClosed();
  if (paths.open === "menu") {
    await adapter.click("menu");
    await adapter.click("about");
  } else {
    await adapter.shortcut();
  }
  await adapter.assertOpen();
  await adapter.click(paths.close);
  await adapter.assertClosed();
}
