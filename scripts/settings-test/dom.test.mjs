import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { createDOMSettingsAdapter } from "./dom.mjs";
import { expect } from "./shared.mjs";

function createSelect() {
  const disabled = { textContent: "Disabled" };
  return {
    tagName: "SELECT",
    options: [disabled],
    selectedOptions: [disabled],
    selectedIndex: 0,
    value: "",
    textContent: "Disabled",
    getAttribute: () => null,
    classList: { contains: () => false },
  };
}

function createAdapter(element, target) {
  const document = { getElementById: () => element };
  if (target === "web") {
    return createDOMSettingsAdapter({
      page: {
        on() {},
        evaluate: (fn, arg) => runInNewContext(`(${fn.toString()})(arg)`, { document, arg }),
      },
    });
  }
  return createDOMSettingsAdapter({
    async command(method, route, body) {
      assert.equal(method, "POST");
      assert.equal(route, "/execute/sync");
      return runInNewContext(`(function () { ${body.script} })(...args)`, { document, args: body.args });
    },
  });
}

for (const target of ["web", "desktop"]) {
  test(`${target} reads the current select index, not a cached selectedOptions collection`, async () => {
    const element = createSelect();
    const adapter = createAdapter(element, target);
    assert.equal((await adapter.read("settings-certificate-active")).value, "Disabled");

    const profile = { textContent: " Test system trust " };
    element.options.push(profile);
    element.selectedIndex = 1;
    element.value = "certificate-id";
    element.textContent = "Disabled Test system trust";
    const selected = await adapter.read("settings-certificate-active");
    assert.equal(selected.value, "Test system trust");
    assert.equal(selected.selectedIndex, 1);
    assert.equal(selected.selectedValue, "certificate-id");
    await expect(adapter, "settings-certificate-active", "value", "Test system trust");

    profile.textContent = "Edited trust";
    assert.equal((await adapter.read("settings-certificate-active")).value, "Edited trust");

    element.selectedIndex = 0;
    element.value = "";
    element.selectedOptions = [profile];
    assert.equal((await adapter.read("settings-certificate-active")).value, "Disabled");

    element.selectedIndex = -1;
    const unselected = await adapter.read("settings-certificate-active");
    assert.equal(unselected.value, undefined, "An absent selection must not look like a selected profile");
    assert.equal(unselected.selectedIndex, -1);
  });

  test(`${target} preserves ordinary input reads`, async () => {
    const element = { ...createSelect(), tagName: "INPUT", value: "Profile name" };
    const state = await createAdapter(element, target).read("settings-certificate-name");
    assert.equal(state.value, "Profile name");
    assert.equal("selectedIndex" in state, false);
  });
}

test("settings expectation errors include the last DOM state and preserve the cause", async () => {
  const cause = new Error("WebDriver connection closed");
  const adapter = { read: async () => { throw cause; } };
  await assert.rejects(expect(adapter, "settings-certificate-active", "value", "Test system trust"), error => {
    assert.equal(error.cause, cause);
    assert.match(error.message, /settings-certificate-active\.value/);
    assert.match(error.message, /last observed state/);
    return true;
  });
});

test("settings timeouts report the mismatched selection without accepting it", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: 0 });
  const state = { exists: true, value: "Disabled", selectedIndex: 0, selectedValue: "" };
  const adapter = {
    async read() {
      t.mock.timers.tick(15_001);
      return state;
    },
  };
  await assert.rejects(expect(adapter, "settings-certificate-active", "value", "Test system trust"), error => {
    assert.match(error.cause.message, /Timed out waiting/);
    assert.ok(error.message.includes(JSON.stringify(state)));
    return true;
  });
});
