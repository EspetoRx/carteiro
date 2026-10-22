import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseFlowRoute, countOptions, flowOptions } from "./options.mjs";

test("each supported Flow entry route has equally likely draw slots", () => {
  assert.deepEqual(
    [0, 1, 2].map(index => chooseFlowRoute(true, size => {
      assert.equal(size, 3);
      return index;
    }, true)),
    ["header", "native", "shortcut"],
  );
  assert.deepEqual(
    [0, 1].map(index => chooseFlowRoute(false, size => {
      assert.equal(size, 2);
      return index;
    })),
    ["header", "shortcut"],
  );
  assert.deepEqual(
    [0, 1].map(index => chooseFlowRoute(true, size => {
      assert.equal(size, 2);
      return index;
    }, false)),
    ["header", "native"],
  );
});

test("Flow count options require creation/import totals to exceed deletions", () => {
  assert.deepEqual(flowOptions(), countOptions);
  assert.throws(() => flowOptions({ "create-how-many-flows": -1 }));
  assert.throws(() => flowOptions({ "create-how-many-flows": 1.5 }));
  assert.throws(() => flowOptions({ unknown: 1 }));
  assert.throws(() => flowOptions({ "create-how-many-flows": 1, "import-how-many-flows": 0 }));
  assert.throws(() => flowOptions({ "check-over-how-many-flows": 5 }));
  assert.throws(() => flowOptions({ "export-how-many-flows": 5 }));
  assert.doesNotThrow(() => flowOptions({
    "create-how-many-flows": 0,
    "import-how-many-flows": 2,
    "check-over-how-many-flows": 2,
    "export-how-many-flows": 2,
    "delete-how-many-flows": 1,
  }));
});
