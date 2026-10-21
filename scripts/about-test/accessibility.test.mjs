import assert from "node:assert/strict";
import { test } from "node:test";
import {
  accessibilityIdentifiersScript,
  accessibilityNamesScript,
  findAccessibilityElementScript,
  parseAccessibilityElement,
  parseAccessibilityIdentifiers,
  parseAccessibilityNames,
} from "./accessibility.mjs";

test("accessibility lookups combine candidate labels and roles into one tree traversal", () => {
  const script = findAccessibilityElementScript({
    names: ["Rename tab", "Renomear aba"],
    roles: ["AXButton", "AXMenuItem"],
    contains: true,
  });
  assert.equal((script.match(/entire contents of front window/g) ?? []).length, 1);
  assert.match(script, /"Rename tab"/);
  assert.match(script, /"Renomear aba"/);
  assert.match(script, /role of uiElement is in \{"AXButton", "AXMenuItem"\}/);
});

test("accessibility actions locate and activate a control within one traversal", () => {
  const script = findAccessibilityElementScript({
    identifier: "requests-menu-new-request",
    roles: ["AXButton"],
  }, "press");
  assert.equal((script.match(/entire contents of front window/g) ?? []).length, 1);
  assert.match(script, /perform action "AXPress" of uiElement/);
  assert.match(script, /return "disabled"/);
});

test("accessibility presence checks avoid requesting element geometry", () => {
  const script = findAccessibilityElementScript({
    names: ["New tab"],
    roles: ["AXButton"],
  }, "exists");
  assert.equal((script.match(/entire contents of front window/g) ?? []).length, 1);
  assert.doesNotMatch(script, /position of uiElement|size of uiElement/);
});

test("macOS accessibility lookups skip stale roles but do not swallow press errors", () => {
  const query = { names: ["Move to..."], roles: ["AXButton"] };
  for (const action of ["exists", "press"]) {
    const script = findAccessibilityElementScript(query, action);
    assert.match(script, /try\s+if \(role of uiElement/);
    assert.match(script, /errorNumber is not -1719 and errorNumber is not -1728 and errorNumber is not -25205/);
    if (action === "press") {
      assert.match(script, /end try\s+if matchesElement then\s+if enabled of uiElement is false then return "disabled"\s+perform action "AXPress"/);
    }
  }
});

test("accessibility element results validate and parse role, state and bounds", () => {
  assert.deepEqual(
    parseAccessibilityElement("AXButton\u001fNew tab\u001ftrue\u001f10,20,30,40"),
    { role: "AXButton", name: "New tab", enabled: true, x: 10, y: 20, width: 30, height: 40 },
  );
  assert.equal(parseAccessibilityElement(""), null);
  assert.throws(() => parseAccessibilityElement("AXButton\u001fNew tab\u001ftrue\u001f10,20"), /Invalid accessibility element/);
});

test("DOM identifier lookups batch controls into one accessibility traversal", () => {
  const script = accessibilityIdentifiersScript(
    ["requests-menu-new-request", "create-request-name"],
    ["AXButton", "AXTextField"],
  );
  assert.equal((script.match(/entire contents of front window/g) ?? []).length, 1);
  assert.deepEqual(
    [...parseAccessibilityIdentifiers("requests-menu-new-request\u001ftrue\ncreate-request-name\u001ffalse\n")],
    [
      ["requests-menu-new-request", { enabled: true }],
      ["create-request-name", { enabled: false }],
    ],
  );
});

test("name lookups return all matching labels from one accessibility traversal", () => {
  const script = accessibilityNamesScript(["Request A", "Request B"], ["AXStaticText"]);
  assert.equal((script.match(/entire contents of front window/g) ?? []).length, 1);
  assert.deepEqual(
    [...parseAccessibilityNames("Request A\u001fAXStaticText\nRequest B\u001fAXGroup\n")],
    [
      ["Request A", ["AXStaticText"]],
      ["Request B", ["AXGroup"]],
    ],
  );
});
