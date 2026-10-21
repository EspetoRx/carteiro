import assert from "node:assert/strict";
import { test } from "node:test";
import { exerciseDocumentation, randomTopics } from "./scenario.mjs";
import { createMacDocumentationAdapter } from "./macos.mjs";

test("macOS search dismisses the native WebKit popup after updating the field", async () => {
  const scripts = [];
  let popupVisible = false;
  const app = createMacDocumentationAdapter({
    async appleScript(script) {
      scripts.push(script);
      assert.doesNotMatch(script, /key code 53/, "Escape would clear a nonempty search query.");
      if (script === "key code 48") {
        popupVisible = false;
        return "";
      }
      if (script.includes('subrole of front window is "AXStandardWindow"')) {
        return String(!popupVisible);
      }
      popupVisible = true;
    },
  });
  for (const value of ["", "HTTP"]) {
    const start = scripts.length;
    await app.search(value);
    const script = scripts[start];
    assert.ok(script.includes(`set value of searchField to ${JSON.stringify(value)}`));
    assert.match(script, /key code 124 using \{command down\}\s+keystroke " "\s+key code 51\s*$/);
    assert.equal(scripts.length - start, 3, "Search must verify the main window is frontmost after dismissing the popup.");
    assert.equal(popupVisible, false);
  }
});

test("macOS topic selection retries a stale accessibility tree before pressing the topic", async () => {
  let attempts = 0;
  let presses = 0;
  const app = createMacDocumentationAdapter({
    async appleScript(script) {
      attempts++;
      assert.match(script, /AXLandmarkNavigation/);
      assert.match(script, /perform action "AXPress".*name is "Downloadables"/);
      if (attempts === 1) {
        const error = new Error("Stale accessibility tree");
        error.stderr = "System Events: Invalid index. (-1719)";
        throw error;
      }
      presses++;
      return "";
    },
  });
  await app.clickTopic("Downloadables");
  assert.equal(attempts, 2);
  assert.equal(presses, 1);
});

test("macOS topic selection propagates automation errors without retrying", async () => {
  let attempts = 0;
  const error = new Error("Automation permission denied");
  error.stderr = "Not authorized to send Apple events. (-1743)";
  const app = createMacDocumentationAdapter({
    async appleScript() { attempts++; throw error; },
  });
  await assert.rejects(app.clickTopic("Downloadables"), actual => actual === error);
  assert.equal(attempts, 1);
});

test("random topics are unique, exclude the active topic, and reject impossible counts", () => {
  const limits = [];
  assert.deepEqual(randomTopics(["Overview", "Auth", "Auth", "Files", "Flows"], 3, "Overview", limit => {
    limits.push(limit);
    return limit - 1;
  }), ["Flows", "Files", "Auth"]);
  assert.deepEqual(limits, [3, 2, 1]);
  assert.throws(() => randomTopics(["Overview"], 1, "Overview"), /only 0 are available/);
});

function adapter() {
  let docs = 0;
  let title = "";
  const visited = [];
  return {
    visited,
    documentationMethods: ["header", "native", "shortcut"],
    releaseMethods: ["header", "native", "shortcut"],
    async snapshot() { return { tabs: 2 + docs, docs, title, body: `Content: ${title}` }; },
    async removeDocumentationTab() { docs = 0; title = ""; },
    async open(method) { visited.push(`documentation:${method}`); docs = 1; title = "Overview"; },
    async waitForArticle() {},
    async topics() { return ["Overview", "Auth", "Files", "Flows"]; },
    async clickTopic(value) { visited.push(value); title = value; },
    async openRelease(method) { visited.push(`release:${method}`); title = "Release notes"; },
    async waitForRelease() {},
  };
}

test("scenario checks topic changes, all opening routes, and release-tab reuse", async () => {
  const app = adapter();
  await exerciseDocumentation(app, 3, () => {});
  assert.equal(app.visited.filter(value => ["Auth", "Files", "Flows"].includes(value)).length, 3);
  for (const method of app.documentationMethods) {
    assert.ok(app.visited.includes(`documentation:${method}`));
    assert.ok(app.visited.includes(`release:${method}`));
  }
});

test("opening content without creating a new tab cannot pass", async () => {
  const app = adapter();
  app.snapshot = async () => ({ tabs: 2, docs: 1, title: "Overview", body: "Text" });
  await assert.rejects(exerciseDocumentation(app, 1, () => {}), /must open in a new tab/);
});

test("unsupported opening routes are reported and omitted", async () => {
  const app = adapter();
  app.documentationMethods = ["header"];
  app.releaseMethods = ["header"];
  app.unsupportedMethods = ["native function-key shortcuts are not controllable"];
  const logs = [];
  await exerciseDocumentation(app, 1, text => logs.push(text));
  assert.ok(logs.some(text => text.includes("SKIP native function-key shortcuts")));
  assert.deepEqual(app.visited.filter(value => value.includes(":")), [
    "documentation:header",
    "documentation:header",
    "documentation:header",
    "documentation:header",
    "release:header",
  ]);
});
