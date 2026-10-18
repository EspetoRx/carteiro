import assert from "node:assert/strict";
import { test } from "node:test";
import {
  aboutShortcutForPlatform,
  desktopAdapterKind,
  desktopTestIncognito,
  isolatedDesktopWindowConfig,
} from "./platform.mjs";

test("desktop About uses native accessibility on macOS and WebDriver on Windows and Linux", () => {
  assert.equal(desktopAdapterKind("darwin"), "macos");
  assert.equal(desktopAdapterKind("win32"), "webdriver");
  assert.equal(desktopAdapterKind("linux"), "webdriver");
  assert.throws(() => desktopAdapterKind("freebsd"), /Unsupported desktop platform/);
});

test("About shortcut uses the platform modifier on macOS, Windows and Linux", () => {
  assert.equal(aboutShortcutForPlatform("darwin"), "Meta+Shift+F2");
  assert.equal(aboutShortcutForPlatform("win32"), "Control+Shift+F2");
  assert.equal(aboutShortcutForPlatform("linux"), "Control+Shift+F2");
});

test("isolated Linux desktop tests use a temporary profile instead of WebKitGTK incognito mode", () => {
  const window = { title: "Carteiro", width: 1300, incognito: false };
  assert.deepEqual(isolatedDesktopWindowConfig(window, "linux", "desktop-test-run"), {
    ...window, incognito: false, width: 1200, dataDirectory: "desktop-test-run",
  });
  assert.deepEqual(isolatedDesktopWindowConfig(window, "darwin", "desktop-test-run"), {
    ...window, incognito: true,
  });
  assert.deepEqual(isolatedDesktopWindowConfig(window, "win32", "desktop-test-run"), {
    ...window, incognito: true,
  });
});
