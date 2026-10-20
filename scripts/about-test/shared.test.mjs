import assert from "node:assert/strict";
import { test } from "node:test";
import { waitFor } from "./shared.mjs";

test("waitFor does not add an extra polling interval after a slow check", async () => {
  let calls = 0;
  await waitFor(async () => {
    calls++;
    await new Promise(resolve => setTimeout(resolve, 200));
    return calls === 3;
  }, "slow check", 450, 100);
  assert.equal(calls, 3);
});

test("waitFor rejects invalid polling intervals", async () => {
  await assert.rejects(waitFor(() => false, "check", 100, 0), /Polling interval/);
});
