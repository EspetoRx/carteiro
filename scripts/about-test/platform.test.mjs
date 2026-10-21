import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import {
  aboutShortcutForPlatform,
  desktopAdapterKind,
  desktopTestIncognito,
  isolatedDesktopWindowConfig,
  linuxDesktopTestEnvironment,
  linuxDesktopDialogEnvironment,
} from "./platform.mjs";

test("desktop About uses native accessibility on macOS and WebDriver on Windows and Linux", () => {
  assert.equal(desktopAdapterKind("darwin"), "macos");
  assert.equal(desktopAdapterKind("win32"), "webdriver");
  assert.equal(desktopAdapterKind("linux"), "webdriver");
  assert.throws(() => desktopAdapterKind("freebsd"), /Unsupported desktop platform/);
});

test("Linux test profiles isolate all XDG storage without mutating the parent environment", () => {
  const parent = {
    DISPLAY: ":99", PATH: "/usr/bin", TAURI_WEBVIEW_AUTOMATION: "true",
    XDG_DATA_HOME: "/existing/data", XDG_CACHE_HOME: "/existing/cache", XDG_CONFIG_HOME: "/existing/config",
  };
  const original = { ...parent };
  const firstRoot = path.resolve("first-test-profile");
  const secondRoot = path.resolve("second-test-profile");
  const first = linuxDesktopTestEnvironment(firstRoot, parent);
  const second = linuxDesktopTestEnvironment(secondRoot, parent);
  assert.equal(first.DISPLAY, parent.DISPLAY);
  assert.equal(first.PATH, parent.PATH);
  assert.equal(first.TAURI_WEBVIEW_AUTOMATION, "true");
  assert.equal(first.GDK_BACKEND, "x11");
  assert.equal(first.GTK_USE_PORTAL, "0");
  for (const [key, directory] of [
    ["XDG_DATA_HOME", "data"], ["XDG_CACHE_HOME", "cache"], ["XDG_CONFIG_HOME", "config"],
  ]) {
    assert.equal(first[key], path.join(firstRoot, directory));
    assert.equal(second[key], path.join(secondRoot, directory));
    assert.notEqual(first[key], second[key]);
  }
  assert.deepEqual(parent, original);
  assert.throws(() => linuxDesktopTestEnvironment("relative-profile", parent), /must be absolute/);
});

test("Linux desktop dialogs consistently use process-owned GTK/X11 instead of Wayland portals", () => {
  const parent = { DISPLAY: ":0", WAYLAND_DISPLAY: "wayland-0", GDK_BACKEND: "wayland", GTK_USE_PORTAL: "1" };
  assert.deepEqual(linuxDesktopDialogEnvironment(parent), {
    ...parent, GDK_BACKEND: "x11", GTK_USE_PORTAL: "0",
  });
  assert.equal(parent.GDK_BACKEND, "wayland");
  assert.equal(parent.GTK_USE_PORTAL, "1");
});
test("About shortcut uses the platform modifier on macOS, Windows and Linux", () => {
  assert.equal(aboutShortcutForPlatform("darwin"), "Meta+Shift+F2");
  assert.equal(aboutShortcutForPlatform("win32"), "Control+Shift+F2");
  assert.equal(aboutShortcutForPlatform("linux"), "Control+Shift+F2");
});

test("isolated desktop tests disable developer tools and Linux uses a temporary non-incognito profile", () => {
  const window = { title: "Carteiro", width: 1300, incognito: false, devtools: true };
  assert.deepEqual(isolatedDesktopWindowConfig(window, "linux", "desktop-test-run"), {
    ...window, devtools: false, incognito: false, width: 1200, dataDirectory: "desktop-test-run",
  });
  assert.deepEqual(isolatedDesktopWindowConfig(window, "darwin", "desktop-test-run"), {
    ...window, devtools: false, incognito: true,
  });
  assert.deepEqual(isolatedDesktopWindowConfig(window, "win32", "desktop-test-run"), {
    ...window, devtools: false, incognito: true,
  });
});
