import assert from "node:assert/strict";
import { test } from "node:test";
import { choosePaths, exerciseAbout } from "./shared.mjs";

test("random draws use two equally likely openings and three equally likely closings", () => {
  const combinations = new Set();
  for (let opening = 0; opening < 2; opening++) {
    for (let closing = 0; closing < 3; closing++) {
      const values = [opening, closing];
      const limits = [];
      const paths = choosePaths({}, limit => {
        limits.push(limit);
        return values.shift();
      });
      assert.deepEqual(limits, [2, 3]);
      combinations.add(`${paths.open}/${paths.close}`);
    }
  }
  assert.deepEqual([...combinations], [
    "shortcut/x", "shortcut/close", "shortcut/backdrop",
    "menu/x", "menu/close", "menu/backdrop",
  ]);
});

test("explicit paths are reproducible and do not invoke the random generator", () => {
  const options = { open: "menu", close: "backdrop" };
  assert.deepEqual(choosePaths(options, () => assert.fail("Unexpected random draw")), options);
});

for (const open of ["menu", "shortcut"]) {
  for (const close of ["x", "close", "backdrop"]) {
    test(`${open}/${close} verifies absence, opening, then disappearance`, async () => {
      const calls = [];
      const adapter = {
        async assertClosed() { calls.push("closed"); },
        async assertOpen() { calls.push("opened"); },
        async shortcut() { calls.push("shortcut"); },
        async click(name) { calls.push(name); },
      };
      await exerciseAbout(adapter, { open, close });
      assert.deepEqual(calls, [
        "closed", ...(open === "menu" ? ["menu", "about"] : ["shortcut"]),
        "opened", close, "closed",
      ]);
    });
  }
}

test("an opening failure never attempts a close or reports a false pass", async () => {
  let closed = false;
  await assert.rejects(exerciseAbout({
    async assertClosed() {},
    async shortcut() {},
    async assertOpen() { throw new Error("Modal did not open"); },
    async click() { closed = true; },
  }, { open: "shortcut", close: "x" }), /Modal did not open/);
  assert.equal(closed, false);
});
