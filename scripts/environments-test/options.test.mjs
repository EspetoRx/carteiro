import assert from "node:assert/strict";
import { test } from "node:test";
import {
  chooseEnvironmentRoute, environmentOptions, countOptions, bindings, supportsEnvironmentShortcut,
} from "./options.mjs";
import { createDOMEnvironmentAdapter } from "./platforms/dom.mjs";
import { createMacEnvironmentAdapter } from "./platforms/macos.mjs";

test("macOS environment snapshots and selection scan only the header and close the selector", async () => {
  const scripts = [];
  const adapter = createMacEnvironmentAdapter({
    async appleScript(script) {
      scripts.push(script);
      if (script.includes('set resultText to ""')) {
        return "environment-choice-none\u001fNo Environment\u001f0\u001e"
          + "environment-choice-copy\u001fPublic API Samples Copy\u001f1\u001e";
      }
      return script.includes('perform action "AXPress"') ? "clicked" : "";
    },
  });
  assert.deepEqual(await adapter.snapshot(), {
    environments: [{ id: "copy", name: "Public API Samples Copy" }],
    activeId: "copy", label: "Public API Samples Copy",
  });
  await adapter.select("copy");
  const lookups = scripts.filter(script => script.includes("set candidates"));
  assert.equal(lookups.length, 4);
  for (const script of lookups) {
    assert.match(script, /set candidates to entire contents of .*AXLandmarkBanner/);
    assert.doesNotMatch(script, /set candidates to entire contents of front window/);
  }
  assert.ok(scripts.some(script => script.includes("key code 53")));
});

test("macOS environment snapshots close the selector and preserve unexpected native errors", async () => {
  const failure = new Error("Native snapshot failed");
  let closed = false;
  const adapter = createMacEnvironmentAdapter({
    async appleScript(script) {
      if (script.includes('set resultText to ""')) throw failure;
      if (script.includes("key code 53")) closed = true;
      return "clicked";
    },
  });
  await assert.rejects(adapter.snapshot(), error => error === failure);
  assert.equal(closed, true);
});

test("macOS header opening retries stale accessibility references after imports", async () => {
  let reads = 0;
  const adapter = createMacEnvironmentAdapter({
    async appleScript(script) {
      assert.match(script, /if errorNumber is not -25205 and errorNumber is not -1728 and errorNumber is not -1719 then error errorText number errorNumber/);
      if (++reads === 1) {
        throw Object.assign(new Error("Stale reference after import"), {
          stderr: "Cannot get group 1. Invalid index. (-1719)",
        });
      }
      return "New Environment\u001f\u001ffalse\u001ftrue\u001f";
    },
  });
  await adapter.header();
  assert.equal(reads, 3);
});

test("macOS target selection waits for the rebuilt variable target control", async () => {
  let reads = 0;
  const keys = [];
  const adapter = createMacEnvironmentAdapter({
    async appleScript(script) {
      if (script.includes('perform action "AXPress"')) return "clicked";
      if (script.includes("set candidates")) {
        return ++reads === 1 ? "missing" : "Default\u001fDefault\u001ffalse\u001ftrue\u001f";
      }
      keys.push(script);
      return "";
    },
  });
  await adapter.chooseTarget(1);
  assert.equal(reads, 2);
  assert.equal(keys.length, 3);
  assert.match(keys[0], /key code 115/);
  assert.match(keys[1], /key code 125/);
  assert.match(keys[2], /key code 36/);
});

test("macOS dismisses AppHeader with a real click at the sidebar accessibility center", async () => {
  let open = true;
  const clicks = [];
  const adapter = createMacEnvironmentAdapter({
    async appleScript() { return open ? "New Environment\u001f\u001ffalse\u001ftrue\u001f" : "missing"; },
    async findAccessibilityElement(query) {
      assert.deepEqual(query, { roles: ["AXButton", "AXCheckBox"], identifier: "environment-sidebar-trigger" });
      return { enabled: true, x: 212, y: 224, width: 36, height: 36 };
    },
    async clickPointer(...point) { clicks.push(point); open = false; },
  });
  await adapter.dismiss("outside");
  assert.deepEqual(clicks, [[230, 242]]);
  assert.equal(open, false);
});

test("macOS native outside clicks avoid the dropdown, while Escape remains a keyboard action", async () => {
  const clicks = [];
  const scripts = [];
  const adapter = createMacEnvironmentAdapter({
    async appleScript(script) { scripts.push(script); return "missing"; },
    async windowRect() { return { x: 205, y: 122, width: 1300, height: 850 }; },
    async clickPointer(...point) { clicks.push(point); },
  });
  await adapter.dismiss("outside");
  assert.deepEqual(clicks, [[1475, 222]]);
  await adapter.dismiss("escape");
  assert.equal(clicks.length, 1);
  assert.ok(scripts.some(script => script.includes("key code 53")));
});

test("macOS outside-click target errors are reported without an Escape fallback", async () => {
  const failure = new Error("Accessibility permission denied");
  const adapter = createMacEnvironmentAdapter({
    async appleScript() { return "New Environment\u001f\u001ffalse\u001ftrue\u001f"; },
    async findAccessibilityElement() { throw failure; },
    async clickPointer() { assert.fail("No click without a valid target"); },
  });
  await assert.rejects(adapter.dismiss("outside"), error => error === failure);
});

test("Environment import shortcut includes Shift in browser and native macOS keyboard input", async () => {
  const keys = [];
  const browser = createDOMEnvironmentAdapter({
    page: { on() {}, keyboard: { async press(key) { keys.push(key); } } },
  });
  await browser.act("import-environment", "shortcut");
  assert.deepEqual(keys, [`${process.platform === "darwin" ? "Meta" : "Control"}+Alt+Shift+m`]);
  const scripts = [];
  const native = createMacEnvironmentAdapter({ async appleScript(script) { scripts.push(script); } });
  await native.act("import-environment", "shortcut");
  assert.equal(scripts.length, 1);
  assert.match(scripts[0], /keystroke "m" using \{command down, option down, shift down\}/);
});

test("Environment automation bindings match the application's default shortcuts", async () => {
  globalThis.localStorage = { getItem: () => null };
  try {
    const { shortcutDefinitions } = await import("../../src/utils/settings/shortcuts.ts");
    for (const [id, binding] of Object.entries(bindings)) {
      assert.equal(binding.toLowerCase(),
        shortcutDefinitions.find(definition => definition.id === id)?.defaultBinding,
        `Automation must send the actual ${id} shortcut`);
    }
  } finally {
    delete globalThis.localStorage;
  }
});

test("Environment routes have exactly one equally likely slot per eligible route", () => {
  assert.deepEqual([0, 1, 2].map(index => chooseEnvironmentRoute(true, size => {
    assert.equal(size, 3);
    return index;
  })), ["header", "native", "shortcut"]);
  assert.deepEqual([0, 1].map(index => chooseEnvironmentRoute(true, size => {
    assert.equal(size, 2);
    return index;
  }, false)), ["header", "native"]);
  assert.deepEqual([0, 1].map(index => chooseEnvironmentRoute(false, size => {
    assert.equal(size, 2);
    return index;
  })), ["header", "shortcut"]);
  assert.equal(chooseEnvironmentRoute(false, size => {
    assert.equal(size, 1);
    return 0;
  }, false), "header");
});

test("bracket navigation shortcuts are excluded only from native Linux desktop automation", () => {
  for (const action of ["next-environment", "previous-environment"]) {
    assert.equal(supportsEnvironmentShortcut(action, { desktop: true, platform: "linux" }), false);
    assert.equal(supportsEnvironmentShortcut(action, { desktop: true, platform: "win32" }), false);
    assert.equal(supportsEnvironmentShortcut(action, { desktop: true, platform: "darwin" }), true);
    assert.equal(supportsEnvironmentShortcut(action, { desktop: false, platform: "linux" }), true);
  }
  assert.equal(supportsEnvironmentShortcut("new-environment", { desktop: true, platform: "linux" }), true);
});

test("Environment counts validate every flag, exact sums and surviving plans", () => {
  assert.deepEqual(environmentOptions(), countOptions);
  for (const key of Object.keys(countOptions)) {
    for (const value of [-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, "2"]) {
      assert.throws(() => environmentOptions({ [key]: value }));
    }
  }
  assert.throws(() => environmentOptions({ unknown: 1 }));
  assert.throws(() => environmentOptions({ toString: 1 }));
  assert.throws(() => environmentOptions({ "create-how-many-environments": 0, "import-how-many-environments": 2 }), /greater/);
  assert.throws(() => environmentOptions({ "delete-how-many-environments": 4 }), /greater/);
  assert.doesNotThrow(() => environmentOptions({
    "create-how-many-environments": Number.MAX_SAFE_INTEGER,
    "import-how-many-environments": 2,
    "delete-how-many-environments": Number.MAX_SAFE_INTEGER,
    "delete-how-many-actual-environments": 1,
  }));
});
