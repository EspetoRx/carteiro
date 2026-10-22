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
