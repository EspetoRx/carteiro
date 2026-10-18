import assert from "node:assert/strict";
import { action, expect, section } from "./shared.mjs";
import { waitFor } from "../about-test/shared.mjs";

const first = "new-request";
const second = "paste-request";
const key = id => `settings-shortcut-${id}`;
const row = id => `settings-shortcut-row-${id}`;
const reset = id => `settings-shortcut-reset-${id}`;
async function record(a, id) {
  await a.click(key(id));
  await a.key("Control+Shift+y");
  await waitFor(async () => /Y/i.test((await a.read(key(id))).text), "recorded shortcut");
}

export const shortcutActions = [
  ...["macos", "windows", "linux"].map(platform => action(`shortcuts-${platform}`, "shortcuts", async a => {
    await a.click(`settings-platform-${platform}`);
    await expect(a, `settings-platform-${platform}`, "pressed", true);
    const before = (await a.read(key(first))).text;
    try {
      await record(a, first);
      const recorded = (await a.read(key(first))).text;
      assert.notEqual(recorded, before);
      await section(a, "general");
      await section(a, "shortcuts");
      await a.click(`settings-platform-${platform}`);
      await expect(a, key(first), "text", recorded);
      if (a.storage) assert.equal((await a.storage()).shortcuts[first][platform], "mod+shift+y");
    } finally {
      if (!(await a.read(reset(first))).disabled) await a.click(reset(first));
    }
    await expect(a, key(first), "text", before);
  })),
  action("shortcuts-cancel", "shortcuts", async a => {
    const before = (await a.read(key(first))).text;
    await a.click(key(first));
    await expect(a, "settings-shortcut-cancel", "exists", true);
    await a.key("Escape");
    await expect(a, key(first), "text", before);
    await a.click(`settings-shortcut-edit-${first}`);
    await a.click("settings-shortcut-cancel");
    await expect(a, key(first), "text", before);
    await a.click(key(first));
    await a.click("settings-platform-windows");
    await expect(a, "settings-shortcut-cancel", "exists", false);
  }),
  action("shortcuts-conflict-reset", "shortcuts", async a => {
    // All runners use isolated profiles, so resetting cannot erase user bindings.
    await a.click("settings-platform-windows");
    try {
      await record(a, first);
      await record(a, second);
      if (a.storage) {
        assert.equal((await a.read(row(first))).conflict, true);
        assert.equal((await a.read(row(second))).conflict, true);
      } else {
        assert.match((await a.read(row(first))).text, /already|used|usado|conflict|conflit/i);
        assert.match((await a.read(row(second))).text, /already|used|usado|conflict|conflit/i);
      }
      await a.click("settings-shortcuts-reset");
      await expect(a, reset(first), "disabled", true);
      await expect(a, reset(second), "disabled", true);
      if (a.storage) assert.deepEqual((await a.storage()).shortcuts, {});
    } finally {
      if (!(await a.read(reset(first))).disabled) await a.click(reset(first));
      if (!(await a.read(reset(second))).disabled) await a.click(reset(second));
    }
  }),
];
