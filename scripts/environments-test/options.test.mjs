import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseEnvironmentRoute, environmentOptions, countOptions } from "./options.mjs";

test("Environment routes have exactly one equally likely slot per eligible route", () => {
  assert.deepEqual([0, 1, 2].map(index => chooseEnvironmentRoute(true, size => {
    assert.equal(size, 3);
    return index;
  })), ["header", "native", "shortcut"]);
  assert.deepEqual([0, 1].map(index => chooseEnvironmentRoute(false, size => {
    assert.equal(size, 2);
    return index;
  })), ["header", "shortcut"]);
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
