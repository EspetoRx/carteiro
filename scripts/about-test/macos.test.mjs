import assert from "node:assert/strict";
import { test } from "node:test";
import { waitForAccessibility } from "./macos.mjs";

function staleReference() {
  return Object.assign(new Error("Loading dialog was removed"), {
    stderr: 'Cannot get group "Carteiro loading dialog". (-1728)',
  });
}

test("a stale loading element is retried, not interpreted as a closed modal", async () => {
  let calls = 0;
  await waitForAccessibility(async () => {
    calls++;
    if (calls === 1) throw staleReference();
    return calls === 3;
  }, "modal disappearance");
  assert.equal(calls, 3);
});

test("persistent stale references time out and preserve the original error", async () => {
  const error = staleReference();
  await assert.rejects(
    waitForAccessibility(async () => { throw error; }, "stable tree", 1),
    failure => failure.message === "Timed out waiting for stable tree." && failure.cause === error,
  );
});

test("permission, syntax and process errors are not retried", async () => {
  for (const code of ["-1719", "-2741", "-600"]) {
    const error = Object.assign(new Error("AppleScript failed"), { stderr: `Error (${code})` });
    let calls = 0;
    await assert.rejects(waitForAccessibility(async () => {
      calls++;
      throw error;
    }, "dialog"), failure => failure === error);
    assert.equal(calls, 1);
  }
});

test("a removed accessibility index is retried without being mistaken for a permission failure", async () => {
  let calls = 0;
  await waitForAccessibility(async () => {
    calls++;
    if (calls === 1) throw Object.assign(new Error("Stale index"), {
      stderr: "Índice inválido. (-1719)",
    });

    return true;
  }, "stable documentation tree");
  assert.equal(calls, 2);
});

test("unresolved AX properties during navigation are retried, but other coercion errors fail", async () => {
  let calls = 0;
  await waitForAccessibility(async () => {
    calls++;
    if (calls === 1) throw Object.assign(new Error("Stale property"), {
      stderr: 'Cannot make name of group "Overview" of application "System Events" into text. (-1700)',
    });
    return true;
  }, "article name");
  assert.equal(calls, 2);
  const invalidType = Object.assign(new Error("Invalid type"), {
    stderr: "Cannot make 42 into a specifier. (-1700)",
  });
  await assert.rejects(waitForAccessibility(async () => { throw invalidType; }, "article"), error => error === invalidType);
});
