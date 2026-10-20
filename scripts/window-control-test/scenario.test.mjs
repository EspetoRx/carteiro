import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { test } from "node:test";
import { exerciseWindowControls } from "./scenario.mjs";

function adapter() {
  let rect = { x: 100, y: 100, width: 800, height: 600 };
  const screen = { x: 0, y: 0, width: 1200, height: 900 };
  const labels = { maximize: "Maximize window" };
  let minimized = false;
  let closed = false;
  const events = [];
  return {
    events,
    screen,
    async windowRect() { return { ...rect }; },
    setWindowRect(value) { rect = value; },
    async screenRect() { return screen; },
    async cursorState(area) { return { cursor: "move", dragging: area === "brand" }; },
    async dragWindow(area, dx, dy) {
      events.push(`drag:${area}:${dx}:${dy}`);
      rect.x += dx;
      rect.y += dy;
      return { cursor: "move", dragging: area === "brand" };
    },
    async doubleClickWindowArea(area) {
      events.push(`double:${area}`);
      if (rect.width === screen.width && rect.height === screen.height) {
        rect = { x: 100, y: 100, width: 800, height: 600 };
      } else {
        rect = { x: 0, y: 0, width: screen.width, height: screen.height };
      }
    },
    async windowControlLabel(name) { return labels[name] ?? name; },
    async clickWindowControl(name) {
      events.push(`control:${name}`);
      if (name === "maximize") {
        if (labels.maximize === "Maximize window") {
          labels.maximize = "Restore window";
          rect = { x: 0, y: 0, width: screen.width, height: screen.height };
        } else {
          labels.maximize = "Maximize window";
          rect = { x: 100, y: 100, width: 800, height: 600 };
        }
      }
      if (name === "minimize") minimized = true;
      if (name === "close") closed = true;
    },
    async assertMinimized() { assert.equal(minimized, true); },
    async restoreMinimized() { minimized = false; },
    async assertWindowClosed() { assert.equal(closed, true); },
  };
}

test("desktop window regression exercises supported dragging, double-click, controls and close", async () => {
  const app = adapter();
  const logs = [];
  await exerciseWindowControls(app, "linux", text => logs.push(text));
  assert.ok(logs.some(text => text.includes("SKIP screen-edge drag checks")));
  assert.ok(logs.some(text => text.includes("SKIP minimize/restore")));
  assert.deepEqual(app.events.filter(event => event.startsWith("double:")), [
    "double:region", "double:region", "double:brand", "double:brand",
  ]);
  assert.deepEqual(app.events.filter(event => event.startsWith("control:")), [
    "control:maximize", "control:maximize", "control:close",
  ]);
  assert.ok(!app.events.includes("control:minimize"));
});

test("Windows WebDriver skips native window drag checks but tests remaining controls", async () => {
  const app = adapter();
  const logs = [];
  await exerciseWindowControls(app, "windows", text => logs.push(text));
  assert.ok(logs.some(text => text.includes("SKIP screen-edge drag checks")));
  assert.ok(logs.some(text => text.includes("SKIP minimize/restore")));
  assert.ok(logs.some(text => text.includes("SKIP brand double-click")));
  assert.deepEqual(app.events.filter(event => event.startsWith("drag:")), ["drag:brand:28:18"]);
  assert.deepEqual(app.events.filter(event => event.startsWith("double:")), ["double:region", "double:region"]);
  assert.ok(!app.events.includes("control:minimize"));
  assert.ok(app.events.includes("control:close"));
});

test("a dropped synthetic double-click is retried without skipping maximize/restore checks", async () => {
  const app = adapter();
  const doubleClick = app.doubleClickWindowArea;
  let attempts = 0;
  app.doubleClickWindowArea = async area => {
    attempts++;
    if (attempts === 1) return;
    await doubleClick(area);
  };
  await exerciseWindowControls(app, "linux", () => {});
  assert.equal(attempts, 5);
  assert.deepEqual(app.events.filter(event => event.startsWith("double:")), [
    "double:region", "double:region", "double:brand", "double:brand",
  ]);
});

test("macOS maximize control enters and exits fullscreen", async () => {
  const app = adapter();
  const screen = app.screen;
  let fullscreen = false;
  app.windowControlLabel = async name => name === "maximize"
    ? fullscreen ? "Exit full screen" : "Enter full screen"
    : name;
  app.clickWindowControl = async name => {
    if (name === "maximize") {
      fullscreen = !fullscreen;
      app.setWindowRect(fullscreen
        ? { x: 0, y: 0, width: screen.width, height: 39 }
        : { x: 100, y: 100, width: 800, height: 600 });
    }
    else if (name === "minimize") await app.assertMinimized();
    else if (name === "close") await app.assertWindowClosed();
  };
  app.exitNativeFullScreen = async () => {
    fullscreen = false;
    app.setWindowRect({ x: screen.x, y: screen.y, width: screen.width, height: screen.height });
  };
  app.assertMinimized = async () => {};
  app.assertWindowClosed = async () => {};
  await exerciseWindowControls(app, "macos", () => {});
});

test("both titlebar drag areas expose move cursor and double-click maximize handlers", async () => {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const css = await readFile(path.join(root, "src/styles/app/app-header.css"), "utf8");
  const appHeader = await readFile(path.join(root, "src/components/app/AppHeader.vue"), "utf8");
  const brandMenu = await readFile(path.join(root, "src/components/app/header/HeaderBrandMenu.vue"), "utf8");
  assert.match(css, /\.titlebar-drag-region\s*\{[^}]*cursor:\s*move/s);
  assert.match(css, /\.brand-menu-trigger\.brand-menu-dragging\s*\{[^}]*cursor:\s*move/s);
  assert.match(appHeader, /class="titlebar-drag-region"[\s\S]*@dblclick\.prevent\.stop="toggleMaximizeWindow"/);
  assert.match(brandMenu, /class="brand-menu-trigger"[\s\S]*@dblclick\.prevent\.stop="toggleMaximizeWindow"/);
});
