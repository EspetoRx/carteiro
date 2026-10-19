import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clickWebDriverElement, clickWebDriverSelector, waitForWebDriverAppReady,
} from "./webdriver-interactions.mjs";

test("desktop readiness waits for both the header and the loading overlay without stale element references", async () => {
  let headerVisible = false;
  let loading = true;
  let calls = 0;
  await waitForWebDriverAppReady(async (method, endpoint, body) => {
    assert.equal(endpoint, "/execute/sync");
    const document = {
      querySelector(selector) {
        const visible = selector === ".app-loading-backdrop" ? loading : headerVisible;
        return visible ? { getClientRects: () => [{}] } : null;
      },
    };
    const ready = new Function("document", body.script)(document);
    calls += 1;
    if (calls === 1) headerVisible = true;
    if (calls === 2) loading = false;
    return ready;
  });
  assert.equal(calls, 3);
});

test("WebDriver element click uses platform-supported native pointer input", async () => {
  const calls = [];
  await clickWebDriverElement(async (method, endpoint, body) => {
    calls.push({ method, endpoint, body });
    if (endpoint.endsWith("/rect")) return { x: 10, y: 20, width: 30, height: 40 };
    if (endpoint === "/execute/sync") return { width: 1200, height: 850 };
  }, "node-button");

  if (process.platform === "linux") {
    assert.equal(calls[0].endpoint, "/element/node-button/rect");
    assert.equal(calls[1].endpoint, "/execute/sync");
    assert.equal(calls[2].endpoint, "/actions");
    assert.deepEqual(calls[2].body.actions[0].actions[0], {
      type: "pointerMove", duration: 0, origin: "viewport", x: 25, y: 40,
    });
    assert.equal(calls[3].endpoint, "/actions");
  } else {
    assert.deepEqual(calls, [{
      method: "POST", endpoint: "/element/node-button/click", body: {},
    }]);
  }
});

test("WebDriver selector click scrolls first, then reacquires the element", async () => {
  const calls = [];
  await clickWebDriverSelector(async (method, endpoint, body) => {
    calls.push({ method, endpoint, body });
    if (endpoint === "/execute/sync") return { width: 1200, height: 850 };
    if (endpoint === "/elements") return [{ "element-6066-11e4-a52e-4f735466cecf": "fresh-node" }];
    if (endpoint.endsWith("/rect")) return { x: 5, y: 6, width: 10, height: 12 };
  }, "#save");

  assert.equal(calls[0].endpoint, "/execute/sync");
  assert.deepEqual(calls[0].body.args, ["#save"]);
  assert.equal(calls[1].endpoint, "/elements");
  assert.equal(calls.some(call => call.endpoint.includes("/fresh-node/")), true);
});

test("WebDriver selector click rejects ambiguous selectors", async () => {
  await assert.rejects(clickWebDriverSelector(async (method, endpoint) => {
    if (endpoint === "/elements") return [{}, {}];
  }, ".duplicate"), /Expected one WebDriver element/);
});
