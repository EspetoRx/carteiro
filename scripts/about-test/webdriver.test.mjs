import assert from "node:assert/strict";
import { test } from "node:test";
import { isTransientDriverStartupError } from "./webdriver.mjs";

test("WebDriver startup retries connection timeouts and refused connections", () => {
  assert.equal(isTransientDriverStartupError(Object.assign(new Error("timed out"), {
    name: "TimeoutError",
  })), true);
  assert.equal(isTransientDriverStartupError(Object.assign(new Error("fetch failed"), {
    cause: Object.assign(new Error("connection refused"), { code: "ECONNREFUSED" }),
  })), true);
});

test("WebDriver startup retries a proxy socket closing before the native driver is ready", () => {
  const error = Object.assign(new TypeError("fetch failed"), {
    cause: Object.assign(new Error("other side closed"), { code: "UND_ERR_SOCKET" }),
  });
  assert.equal(isTransientDriverStartupError(error), true);
});

test("WebDriver startup does not retry unrelated errors", () => {
  assert.equal(isTransientDriverStartupError(new Error("unexpected")), false);
  assert.equal(isTransientDriverStartupError(Object.assign(new TypeError("fetch failed"), {
    cause: Object.assign(new Error("DNS failure"), { code: "ENOTFOUND" }),
  })), false);
});
