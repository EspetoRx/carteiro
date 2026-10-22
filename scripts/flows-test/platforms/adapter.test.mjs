import assert from "node:assert/strict";
import { test } from "node:test";
import { createFlowAdapter } from "./adapter.mjs";

test("macOS Flow list retries a stale accessibility tree", async () => {
  let attempts = 0;
  const adapter = createFlowAdapter({
    async appleScript() {
      if (++attempts === 1) {
        const error = new Error("Stale accessibility tree");
        error.stderr = "System Events: Índice inválido. (-1719)";
        throw error;
      }
      return "flow-list-item-flow-1\u001fNew Flow\u001e";
    },
  });

  assert.deepEqual(await adapter.state(), {
    flows: [{ id: "flow-1", name: "New Flow" }],
  });
  assert.equal(attempts, 2);
});

test("macOS Flow list propagates non-stale accessibility errors", async () => {
  const error = new Error("Accessibility permission denied");
  error.stderr = "Not authorized to send Apple events. (-1743)";
  const adapter = createFlowAdapter({
    async appleScript() { throw error; },
  });

  await assert.rejects(adapter.state(), actual => actual === error);
});

test("Linux Flow header retries a pointer click that did not expand the menu", {
  skip: process.platform !== "linux",
}, async () => {
  let expanded = false;
  let triggerClicks = 0;
  const adapter = createFlowAdapter({
    async command(method, endpoint, body) {
      if (endpoint === "/execute/sync") {
        if (body.script.includes("scrollIntoView")) return undefined;
        if (body.args[0] === "flow-action-new-flow") {
          return expanded ? { exists: true } : { exists: false };
        }
        if (body.script.includes('getElementById("flows-menu-trigger")')) {
          return expanded;
        }
        return { width: 800, height: 600 };
      }
      if (endpoint === "/elements") {
        return [{ "element-6066-11e4-a52e-4f735466cecf": "flows-trigger" }];
      }
      if (endpoint === "/element/flows-trigger/rect") {
        return { x: 50, y: 20, width: 50, height: 20 };
      }
      if (endpoint === "/actions" && method === "POST") {
        triggerClicks++;
        if (triggerClicks === 2) expanded = true;
        return {};
      }
      if (endpoint === "/actions" && method === "DELETE") return {};
      throw new Error(`Unexpected WebDriver command: ${method} ${endpoint}`);
    },
  });

  await adapter.openHeader();

  assert.equal(triggerClicks, 2);
});
