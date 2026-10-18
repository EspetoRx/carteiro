import assert from "node:assert/strict";
import { test } from "node:test";
import { exerciseDocumentation, randomTopics } from "./scenario.mjs";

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
