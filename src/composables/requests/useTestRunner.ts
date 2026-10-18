import type { HttpResponsePayload } from "../../types/requests/http";
import type {
  PostRequestScriptResult,
  TestAssertion,
  TestRunResult,
} from "../../types/requests/tests";

type ResponseForTest = Omit<HttpResponsePayload, "body"> & {
  body: string;
  json: () => unknown;
};

export interface TestContext {
  env: {
    get: (key: string) => string | undefined;
    set: (key: string, value: unknown) => void;
  };
}

export function runPreRequestScript(
  script: string,
  ct: TestContext,
): string | undefined {
  try {
    const execute = new Function("ct", `"use strict";\n${script}`) as (
      ct: TestContext,
    ) => void;
    execute(ct);
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

function formatValue(value: unknown): string {
  if (typeof value === "string") return `\"${value}\"`;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function createExpect(value: unknown) {
  return {
    toBe(expected: unknown) {
      if (!Object.is(value, expected)) {
        throw new Error(
          `Expected ${formatValue(value)} to be ${formatValue(expected)}`,
        );
      }
    },
    toBeCloseTo(expected: number, precision = 2) {
      const threshold = Math.pow(10, -precision) / 2;
      if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        !Number.isFinite(expected) ||
        Math.abs(value - expected) >= threshold
      ) {
        throw new Error(
          `Expected ${formatValue(value)} to be close to ${formatValue(expected)}`,
        );
      }
    },
    toBeDefined() {
      if (value === undefined) {
        throw new Error("Expected value to be defined");
      }
    },
    toEqual(expected: unknown) {
      if (JSON.stringify(value) !== JSON.stringify(expected)) {
        throw new Error(
          `Expected ${formatValue(value)} to equal ${formatValue(expected)}`,
        );
      }
    },
    toContain(expected: unknown) {
      if (
        (typeof value !== "string" && !Array.isArray(value)) ||
        !value.includes(expected as never)
      ) {
        throw new Error(
          `Expected ${formatValue(value)} to contain ${formatValue(expected)}`,
        );
      }
    },
    toBeTruthy() {
      if (!value)
        throw new Error(`Expected ${formatValue(value)} to be truthy`);
    },
    toBeFalsy() {
      if (value) throw new Error(`Expected ${formatValue(value)} to be falsy`);
    },
    toBeGreaterThan(expected: number) {
      if (typeof value !== "number" || value <= expected) {
        throw new Error(
          `Expected ${formatValue(value)} to be greater than ${formatValue(expected)}`,
        );
      }
    },
    toBeGreaterThanOrEqual(expected: number) {
      if (typeof value !== "number" || value < expected) {
        throw new Error(
          `Expected ${formatValue(value)} to be greater than or equal to ${formatValue(expected)}`,
        );
      }
    },
    toBeInstanceOf(expected: Function) {
      if (typeof expected !== "function" || !(value instanceof expected)) {
        throw new Error(
          `Expected ${formatValue(value)} to be an instance of ${expected.name || "the supplied constructor"}`,
        );
      }
    },
    toBeLessThan(expected: number) {
      if (typeof value !== "number" || value >= expected) {
        throw new Error(
          `Expected ${formatValue(value)} to be less than ${formatValue(expected)}`,
        );
      }
    },
    toBeLessThanOrEqual(expected: number) {
      if (typeof value !== "number" || value > expected) {
        throw new Error(
          `Expected ${formatValue(value)} to be less than or equal to ${formatValue(expected)}`,
        );
      }
    },
    toBeNaN() {
      if (typeof value !== "number" || !Number.isNaN(value)) {
        throw new Error(`Expected ${formatValue(value)} to be NaN`);
      }
    },
    toBeNull() {
      if (value !== null)
        throw new Error(`Expected ${formatValue(value)} to be null`);
    },
    toExist() {
      if (value === null || value === undefined) {
        throw new Error(`Expected ${formatValue(value)} to exist`);
      }
    },
    toBeUndefined() {
      if (value !== undefined) {
        throw new Error(`Expected ${formatValue(value)} to be undefined`);
      }
    },
  };
}

function formatScriptValue(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    const serialized = JSON.stringify(value);
    return serialized === undefined ? String(value) : serialized;
  } catch {
    return String(value);
  }
}

export function runPostRequestScript(
  script: string,
  response: HttpResponsePayload,
  ct: TestContext,
): PostRequestScriptResult {
  const assertions: TestAssertion[] = [];
  const logs: string[] = [];
  const startedAt = performance.now();
  const responseForScript: ResponseForTest = {
    ...response,
    json() {
      try {
        return JSON.parse(response.body);
      } catch {
        throw new Error("Response body is not valid JSON");
      }
    },
  };
  const scriptConsole = {
    log: (...values: unknown[]) => logs.push(values.map(formatScriptValue).join(" ")),
    info: (...values: unknown[]) => logs.push(values.map(formatScriptValue).join(" ")),
    warn: (...values: unknown[]) => logs.push(values.map(formatScriptValue).join(" ")),
    error: (...values: unknown[]) => logs.push(values.map(formatScriptValue).join(" ")),
  };
  const assert = (condition: unknown, message?: string) => {
    const name = message || `Assertion ${assertions.length + 1}`;
    assertions.push({
      name,
      passed: Boolean(condition),
      ...(!condition ? { message: "Assertion failed" } : {}),
    });
  };

  let error: string | undefined;
  try {
    const execute = new Function(
      "response",
      "ct",
      "assert",
      "expect",
      "console",
      `"use strict";\n${script}`,
    ) as (
      response: ResponseForTest,
      ct: TestContext,
      assertFn: typeof assert,
      expect: typeof createExpect,
      console: typeof scriptConsole,
    ) => void;
    execute(responseForScript, ct, assert, createExpect, scriptConsole);
  } catch (executionError) {
    error =
      executionError instanceof Error
        ? executionError.message
        : String(executionError);
  }

  return {
    assertions,
    logs,
    durationMs: performance.now() - startedAt,
    error,
  };
}

export function runTests(
  script: string,
  response: HttpResponsePayload,
  ct: TestContext,
): TestRunResult {
  const assertions: TestAssertion[] = [];
  const startedAt = performance.now();
  const responseForTest: ResponseForTest = {
    ...response,
    json() {
      try {
        return JSON.parse(response.body);
      } catch {
        throw new Error("Response body is not valid JSON");
      }
    },
  };

  const test = (name: string, assertion: () => void) => {
    try {
      assertion();
      assertions.push({ name, passed: true });
    } catch (error) {
      assertions.push({
        name,
        passed: false,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  };

  let error: string | undefined;
  try {
    const execute = new Function(
      "response",
      "test",
      "expect",
      "ct",
      `"use strict";\n${script}`,
    ) as (
      response: ResponseForTest,
      testFn: typeof test,
      expect: typeof createExpect,
      ct: TestContext,
    ) => void;
    execute(responseForTest, test, createExpect, ct);
  } catch (executionError) {
    error =
      executionError instanceof Error
        ? executionError.message
        : String(executionError);
  }

  return {
    assertions,
    durationMs: performance.now() - startedAt,
    error,
  };
}
