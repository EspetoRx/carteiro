import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseWorkspaceRoute, workspaceOptions, countOptions } from "./options.mjs";
import { jsonArgument } from "./platforms/native.mjs";

test("native Windows JSON arguments preserve localized text and spaces", () => {
  const payload = ["Workspace", "ワークスペース", "工作区", "Área de trabalho"];
  assert.equal(Buffer.from(jsonArgument(payload), "base64").toString("utf8"), JSON.stringify(payload));
  const workspaceName = "Área de trabalho 日本語";
  assert.equal(Buffer.from(jsonArgument(workspaceName), "base64").toString("utf8"), JSON.stringify(workspaceName));
});

test("each eligible Workspace route has exactly one equally likely draw slot", () => {
  assert.deepEqual([0, 1, 2].map(index => chooseWorkspaceRoute(true, size => {
    assert.equal(size, 3);
    return index;
  })), ["header", "native", "shortcut"]);
  assert.deepEqual([0, 1].map(index => chooseWorkspaceRoute(false, size => {
    assert.equal(size, 2);
    return index;
  })), ["header", "shortcut"]);
});

test("the route selector can exclude keyboard shortcuts unsupported by a platform driver", () => {
  assert.deepEqual([0, 1].map(index => chooseWorkspaceRoute(true, size => {
    assert.equal(size, 2);
    return index;
  }, false)), ["header", "native"]);
  assert.equal(chooseWorkspaceRoute(false, size => {
    assert.equal(size, 1);
    return 0;
  }, false), "header");
});

test("workspace counts reject unsafe, fractional, negative, unknown or non-surviving plans", () => {
  assert.deepEqual(workspaceOptions(), countOptions);
  for (const value of [-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, "2"]) {
    assert.throws(() => workspaceOptions({ "create-how-many-workspaces": value }));
  }
  assert.throws(() => workspaceOptions({ unknown: 1 }));
  assert.throws(() => workspaceOptions({ toString: 1 }));
  assert.throws(() => workspaceOptions({ "create-how-many-workspaces": 1, "import-how-many-workspaces": 1 }), /greater/);
  assert.throws(() => workspaceOptions({ "delete-how-many-workspaces": 3, "delete-how-many-actual-workspaces": 1 }), /greater/);
  assert.equal(workspaceOptions({ "create-how-many-workspaces": 4 })["create-how-many-workspaces"], 4);
  assert.doesNotThrow(() => workspaceOptions({
    "create-how-many-workspaces": Number.MAX_SAFE_INTEGER,
    "import-how-many-workspaces": 2,
    "delete-how-many-workspaces": Number.MAX_SAFE_INTEGER,
    "delete-how-many-actual-workspaces": 1,
  }));
});
