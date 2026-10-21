import assert from "node:assert/strict";
import { test } from "node:test";
import { activateMacCollections, macTimeouts, pointerClickScript, waitForAccessibility } from "./macos.mjs";
import { runInNewContext } from "node:vm";

test("native pointer clicks carry a single-click count on both events and a nonzero press duration", () => {
  for (const [button, types, index] of [["left", [5, 1, 2], 0], ["right", [5, 3, 4], 1]]) {
    const events = [];
    const pauses = [];
    let clock = 0;
    runInNewContext(pointerClickScript(120, 230, button), {
      ObjC: { import() {} },
      $: {
        kCGMouseEventClickState: 1,
        CGEventCreateMouseEvent: (_source, type, point, button) => ({ type, x: point.x, y: point.y, button }),
        CGEventSetIntegerValueField: (event, field, value) => { assert.equal(field, 1); event.count = value; },
        CGEventPost: (_tap, event) => events.push({ ...event, time: clock }),
        NSThread: { sleepForTimeInterval(seconds) { pauses.push(seconds); clock += seconds; } },
      },
    });
    assert.deepEqual(events.map(event => event.type), types);
    assert.ok(events.every(event => event.x === 120 && event.y === 230));
    assert.ok(events.slice(1).every(event => event.button === index && event.count === 1));
    assert.ok(events[2].time > events[1].time);
    assert.deepEqual(pauses, [0.1, 0.05]);
  }
});

test("macOS accessibility waits use the short UI deadline and preserve explicit overrides", async t => {
  t.mock.timers.enable({ apis: ["Date"] });
  assert.deepEqual(macTimeouts, { ui: 5_000, script: 8_000, startup: 15_000 });
  for (const timeout of [undefined, 2_000]) {
    let calls = 0;
    await assert.rejects(waitForAccessibility(async () => {
      calls++;
      t.mock.timers.tick(1_000);
      return false;
    }, "missing control", timeout), /Timed out waiting for missing control/);
    assert.equal(calls, (timeout ?? macTimeouts.ui) / 1_000);
  }
});

test("Collections activation supports native pressed-button roles and guards against closing an active panel", async () => {
  let calls = 0;
  await activateMacCollections({
    async appleScript(script) {
      calls++;
      assert.match(script, /role of uiElement is in \{"AXButton", "AXCheckBox"\}/);
      assert.match(script, /AXDOMIdentifier/);
      assert.match(script, /sidebar-collections-toggle/);
      const activeCheck = script.indexOf('if (value of uiElement as text) is "1" then return "ready"');
      assert.ok(activeCheck >= 0 && activeCheck < script.indexOf('perform action "AXPress"'));
      return "ready";
    },
  });
  assert.equal(calls, 1);
});

test("Collections activation retries an unavailable control instead of treating it as success", async () => {
  let calls = 0;
  await activateMacCollections({
    async appleScript() {
      return ++calls === 1 ? "missing" : "ready";
    },
  });
  assert.equal(calls, 2);
});

test("Collections activation preserves unexpected automation errors", async () => {
  const failure = new Error("Native automation failed");
  await assert.rejects(activateMacCollections({
    async appleScript() { throw failure; },
  }), error => error === failure);
});

function staleReference() {
  return Object.assign(new Error("Loading dialog was removed"), {
    stderr: 'Cannot get group "Carteiro loading dialog". (-1728)',
  });
}

test("a stale loading element is retried, not interpreted as a closed modal", async () => {
  let calls = 0;
  await waitForAccessibility(async () => {
    calls++;
    if (calls === 1) throw staleReference();
    return calls === 3;
  }, "modal disappearance");
  assert.equal(calls, 3);
});

test("persistent stale references time out and preserve the original error", async () => {
  const error = staleReference();
  await assert.rejects(
    waitForAccessibility(async () => { throw error; }, "stable tree", 1),
    failure => failure.message === "Timed out waiting for stable tree." && failure.cause === error,
  );
});

test("permission, syntax and process errors are not retried", async () => {
  for (const code of ["-1719", "-2741", "-600"]) {
    const error = Object.assign(new Error("AppleScript failed"), { stderr: `Error (${code})` });
    let calls = 0;
    await assert.rejects(waitForAccessibility(async () => {
      calls++;
      throw error;
    }, "dialog"), failure => failure === error);
    assert.equal(calls, 1);
  }
});

test("a removed accessibility index is retried without being mistaken for a permission failure", async () => {
  let calls = 0;
  await waitForAccessibility(async () => {
    calls++;
    if (calls === 1) throw Object.assign(new Error("Stale index"), {
      stderr: "Índice inválido. (-1719)",
    });

    return true;
  }, "stable documentation tree");
  assert.equal(calls, 2);
});

test("unresolved AX properties during navigation are retried, but other coercion errors fail", async () => {
  let calls = 0;
  await waitForAccessibility(async () => {
    calls++;
    if (calls === 1) throw Object.assign(new Error("Stale property"), {
      stderr: 'Cannot make name of group "Overview" of application "System Events" into text. (-1700)',
    });
    return true;
  }, "article name");
  assert.equal(calls, 2);
  const invalidType = Object.assign(new Error("Invalid type"), {
    stderr: "Cannot make 42 into a specifier. (-1700)",
  });
  await assert.rejects(waitForAccessibility(async () => { throw invalidType; }, "article"), error => error === invalidType);
});
