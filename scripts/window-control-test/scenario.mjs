import assert from "node:assert/strict";
import { waitFor } from "../about-test/shared.mjs";
import { macTimeouts } from "../about-test/macos.mjs";

function near(value, expected, tolerance = 36) {
  return Math.abs(value - expected) <= tolerance;
}

async function waitForWindow(runtime, check, description, timeout = runtime.appleScript ? macTimeouts.ui : 10_000) {
  let lastRect;
  try {
    await waitFor(async () => {
      lastRect = await runtime.windowRect();
      return check(lastRect);
    }, description, timeout);
  } catch (error) {
    throw new Error(`${error.message} Last window bounds: ${JSON.stringify(lastRect)}`, { cause: error });
  }
}

async function doubleClickUntil(runtime, area, check, description) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    await runtime.doubleClickWindowArea(area);
    try {
      await waitForWindow(runtime, check, description, 2_500);
      return;
    } catch (error) {
      if (!error.message.startsWith("Timed out waiting for")) throw error;
      lastError = error;
    }
  }
  throw lastError;
}

function isMaximized(rect, screen) {
  return rect.width >= screen.width - 48 && rect.height >= screen.height - 72;
}

export async function exerciseWindowControls(runtime, platform, log = console.log) {
  const original = await runtime.windowRect();
  const screen = await runtime.screenRect();
  assert.ok(original.width > 0 && original.height > 0, "Desktop window must have measurable bounds.");
  assert.ok(screen.width > 0 && screen.height > 0, "Primary display dimensions must be measurable.");

  const blankCursor = await runtime.cursorState("region");
  assert.equal(blankCursor.cursor, "move", "The blank header drag region must show the move cursor.");
  const brandCursor = await runtime.dragWindow("brand", 28, 18, 350);
  assert.equal(brandCursor.cursor, "move", "Holding the Carteiro menu must show the move cursor.");
  assert.equal(brandCursor.dragging, true, "Holding the Carteiro menu must activate its drag state.");
  log("PASS move cursor: held Carteiro menu and blank titlebar region");

  const edges = platform === "windows" || platform === "linux" ? [] : ["right", "bottom", "top", "left"];
  if (platform === "windows") {
    log("SKIP screen-edge drag checks: Windows WebDriver cannot move the native window during a drag.");
  } else if (platform === "linux") {
    log("SKIP screen-edge drag checks: WebKitGTK WebDriver cannot keep pointer coordinates in bounds while the window moves.");
  }
  for (const edge of edges) {
    const before = await runtime.windowRect();
    const dx = edge === "left" ? screen.x - before.x : edge === "right" ? screen.x + screen.width - (before.x + before.width) : 0;
    const dy = edge === "top" ? screen.y - before.y : edge === "bottom" ? screen.y + screen.height - (before.y + before.height) : 0;
    const move = await runtime.dragWindow("region", dx, dy, 100);
    assert.equal(move.cursor, "move", `The titlebar drag region must retain the move cursor at the ${edge} edge.`);
    await waitForWindow(runtime, rect => {
      if (edge === "left") return near(rect.x, screen.x);
      if (edge === "right") return near(rect.x + rect.width, screen.x + screen.width);
      if (edge === "top") return near(rect.y, screen.y);
      return near(rect.y + rect.height, screen.y + screen.height);
    }, `window to reach ${edge} screen edge`);
    log(`PASS window drag and screen-edge snap: ${edge}`);
    await runtime.setWindowRect(before);
  }

  const doubleClickAreas = platform === "windows" ? ["region"] : ["region", "brand"];
  if (platform === "windows") {
    log("SKIP brand double-click: Windows WebDriver cannot reliably double-click the menu trigger.");
  }
  for (const area of doubleClickAreas) {
    await doubleClickUntil(
      runtime,
      area,
      rect => isMaximized(rect, screen),
      `${area} double-click to fill the monitor`,
    );
    await doubleClickUntil(
      runtime,
      area,
      rect => !isMaximized(rect, screen),
      `${area} double-click to restore the window`,
    );
    log(`PASS double-click maximize/restore: ${area}`);
  }

  if (platform === "windows" || platform === "linux") {
    const reason = platform === "windows"
      ? "Windows WebDriver cannot restore a minimized native window."
      : "Xvfb does not provide a window manager to minimize and restore the native window.";
    log(`SKIP minimize/restore: ${reason}`);
  } else {
    const beforeMinimize = await runtime.windowRect();
    await runtime.clickWindowControl("minimize");
    await runtime.assertMinimized();
    await runtime.restoreMinimized(beforeMinimize);
    await waitForWindow(runtime, rect => near(rect.x, beforeMinimize.x) && near(rect.y, beforeMinimize.y), "minimized window to return to its previous position");
    log(`PASS minimize/restore button: ${platform}`);
  }

  const maximizeLabel = await runtime.windowControlLabel("maximize");
  if (!maximizeLabel) throw new Error("The platform maximize control was not accessible.");
  await runtime.clickWindowControl("maximize");
  if (platform === "macos") {
    await waitForWindow(runtime, rect =>
      rect.width >= screen.width - 48 && rect.height < screen.height - 72,
    "macOS window to enter full screen");
    await runtime.exitNativeFullScreen();
    await waitForWindow(runtime, rect => isMaximized(rect, screen), "macOS window to return from full screen");
  } else {
    await waitFor(async () => await runtime.windowControlLabel("maximize") === "Restore window", "maximize control to activate");
    await waitForWindow(runtime, rect => isMaximized(rect, screen), "window maximize button to fill the monitor");
    await runtime.clickWindowControl("maximize");
    await waitFor(async () => await runtime.windowControlLabel("maximize") === "Maximize window", "maximize control to restore");
  }
  log(`PASS maximize/restore button: ${platform}`);

  await runtime.clickWindowControl("close");
  await runtime.assertWindowClosed();
  log(`PASS close button: ${platform}`);
}
