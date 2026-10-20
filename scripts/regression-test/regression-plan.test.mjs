import assert from "node:assert/strict";
import { test } from "node:test";
import { runRegression, runRegressionSuite } from "./regression-plan.mjs";

const inOrder = limit => limit - 1;

test("reporter rounds retain their external numbering in steps and failure summaries", async () => {
  const messages = [];
  const failures = await runRegressionSuite({
    targets: ["web"], runs: 1, roundOffset: 1, totalRuns: 3,
    scenarios: { async fixture() { throw new Error("Fixture failure"); } },
    createRuntime: async () => ({ async dispose() {} }),
    log: text => messages.push(text), draw: inOrder,
  });
  assert.equal(failures[0].round, 2);
  assert.ok(messages.some(text => text.startsWith("[round 2/3][web] START fixture")));
  assert.ok(messages.some(text => text.includes("[round 2][web]")));
});

test("successful scenarios share a runtime and final scenarios run last", async () => {
  const events = [];
  const runtime = { async dispose() { events.push("dispose"); } };
  const exercise = name => async actual => {
    assert.equal(actual, runtime);
    events.push(name);
  };
  const messages = [];
  const failures = await runRegression(async () => {
    events.push("setup");
    return runtime;
  }, {
    first: exercise("first"),
    second: exercise("second"),
    async skipped() { return false; },
  }, text => messages.push(text), inOrder, {
    final: exercise("final"),
  });
  assert.deepEqual(failures, []);
  assert.deepEqual(events, ["setup", "first", "second", "final", "dispose"]);
  assert.ok(messages.includes("PASS first"));
  assert.ok(messages.includes("PASS second"));
  assert.ok(messages.includes("PASS final"));
  assert.ok(!messages.includes("PASS skipped"));
});

test("isolated scenarios dispose their runtime before the next scenario", async () => {
  const events = [];
  let created = 0;
  const failures = await runRegression(async () => {
    const id = ++created;
    events.push(`setup ${id}`);
    return { id, async dispose() { events.push(`dispose ${id}`); } };
  }, {
    async first(runtime) { events.push(`first ${runtime.id}`); },
    async skipped(runtime) {
      events.push(`skipped ${runtime.id}`);
      return false;
    },
  }, () => {}, inOrder, {}, true);
  assert.deepEqual(failures, []);
  assert.deepEqual(events, [
    "setup 1", "first 1", "dispose 1",
    "setup 2", "skipped 2", "dispose 2",
  ]);
});

test("a fresh-runtime workflow is isolated before and after otherwise shared scenarios", async () => {
  const events = [];
  let created = 0;
  const exercise = name => async runtime => { events.push(`${name} ${runtime.id}`); };
  const isolated = Object.assign(exercise("workspaces"), { freshRuntime: true });
  const failures = await runRegression(async () => {
    const id = ++created;
    events.push(`setup ${id}`);
    return { id, async dispose() { events.push(`dispose ${id}`); } };
  }, {
    first: exercise("first"),
    workspaces: isolated,
    last: exercise("last"),
    shared: exercise("shared"),
  }, () => {}, inOrder);
  assert.deepEqual(failures, []);
  assert.deepEqual(events, [
    "setup 1", "first 1", "dispose 1",
    "setup 2", "workspaces 2", "dispose 2",
    "setup 3", "last 3", "shared 3", "dispose 3",
  ]);
});

test("a timeout stops dependent steps, disposes the failed runtime and continues on a new one", async () => {
  const events = [];
  let created = 0;
  const error = new Error('Timed out waiting for desktop text "Desktop folder request".');
  const failures = await runRegression(async () => {
    const id = ++created;
    return { id, async dispose() { events.push(`dispose ${id}`); } };
  }, {
    async collections(runtime) {
      events.push(`collections ${runtime.id}`);
      throw error;
    },
    async independent(runtime) {
      events.push(`independent ${runtime.id}`);
    },
  }, () => {}, inOrder);
  assert.deepEqual(failures, [{ name: "collections", phase: "scenario", error }]);
  assert.deepEqual(events, ["collections 1", "dispose 1", "independent 2", "dispose 2"]);
});

test("setup failures are reported and retried for the next independent scenario", async () => {
  const error = new Error("WebDriver unavailable");
  let attempts = 0;
  let continued = false;
  let disposed = false;
  const failures = await runRegression(async () => {
    if (++attempts === 1) throw error;
    return { async dispose() { disposed = true; } };
  }, {
    async unavailable() { assert.fail("A scenario must not run without its runtime"); },
    async independent() { continued = true; },
  }, () => {}, inOrder);
  assert.deepEqual(failures, [{ name: "unavailable", phase: "setup", error }]);
  assert.equal(attempts, 2);
  assert.equal(continued, true);
  assert.equal(disposed, true);
});

test("cleanup failures do not hide the scenario error or prevent independent tests", async () => {
  const scenarioError = new Error("Broken action");
  const cleanupError = new Error("Cannot close the failed session");
  let created = 0;
  let continued = false;
  const failures = await runRegression(async () => {
    const id = ++created;
    return { async dispose() { if (id === 1) throw cleanupError; } };
  }, {
    async broken() { throw scenarioError; },
    async independent() { continued = true; },
  }, () => {}, inOrder);
  assert.deepEqual(failures, [
    { name: "broken", phase: "scenario", error: scenarioError },
    { name: "broken", phase: "cleanup", error: cleanupError },
  ]);
  assert.equal(created, 2);
  assert.equal(continued, true);
});

test("final cleanup errors are retained even after the last scenario succeeds", async () => {
  const error = new Error("Cannot clean up");
  const failures = await runRegression(async () => ({
    async dispose() { throw error; },
  }), { async last() {} }, () => {}, inOrder);
  assert.deepEqual(failures, [{ name: "last", phase: "cleanup", error }]);
});

for (const platform of ["linux", "darwin", "win32"]) {
  test(`${platform}: failures in final scenarios do not stop window controls, other targets or rounds`, async () => {
    const messages = [];
    const events = [];
    let created = 0;
    let disposed = 0;
    const failures = await runRegressionSuite({
      targets: ["desktop", "web"],
      runs: 2,
      platform,
      draw: inOrder,
      log: text => messages.push(text),
      async createRuntime(target) {
        created++;
        return { target, async dispose() { disposed++; } };
      },
      scenarios: {
        async independent(runtime) { events.push(`independent ${runtime.target}`); },
      },
      finalScenarios: {
        async collections(runtime) {
          events.push(`collections ${runtime.target}`);
          throw new Error(`Broken collections on ${runtime.target}`);
        },
        async quit(runtime) {
          if (runtime.target === "web") return false;
          events.push("quit desktop");
          throw new Error("Broken quit");
        },
      },
      desktopScenarios: {
        async windowControls(runtime) {
          assert.equal(runtime.target, "desktop");
          events.push("windowControls desktop");
          throw new Error("Broken window controls");
        },
      },
    });
    assert.deepEqual(events, [
      "independent desktop", "collections desktop", "quit desktop", "windowControls desktop",
      "independent web", "collections web",
      "independent desktop", "collections desktop", "quit desktop", "windowControls desktop",
      "independent web", "collections web",
    ]);
    assert.equal(created, disposed);
    assert.equal(failures.length, 8);
    for (const failure of failures) {
      assert.equal(failure.platform, platform);
      assert.ok([1, 2].includes(failure.round));
      assert.ok(["web", "desktop"].includes(failure.target));
      assert.equal(failure.phase, "scenario");
    }
    const summaryStart = messages.indexOf("\nResumo da regressão");
    assert.ok(summaryStart > 0);
    const summary = messages.slice(summaryStart + 1);
    assert.equal(summary.length, failures.length + 1);
    assert.equal(summary[0], "\u001b[31mNÃO PASSOU: 8 falha(s).\u001b[0m");
    for (const failure of failures) {
      assert.ok(summary.some(text => text.includes(
        `[round ${failure.round}][${failure.target}][${platform}] ${failure.name} (scenario): ${failure.error.message}`,
      )));
    }
    assert.ok(!messages.some(text => /PASS (collections|quit|windowControls)$/.test(text)));
  });
}

test("suite reports success without creating runtimes for empty scenario lists", async () => {
  const messages = [];
  let created = 0;
  const failures = await runRegressionSuite({
    targets: ["web", "desktop"],
    runs: 1,
    scenarios: {},
    async createRuntime() { created++; },
    log: text => messages.push(text),
    draw: inOrder,
  });
  assert.equal(created, 0);
  assert.deepEqual(failures, []);
  assert.deepEqual(messages, ["\nResumo da regressão", "Nenhum teste falhou."]);
});

test("persistent setup failures still produce a complete final summary", async () => {
  const messages = [];
  const failures = await runRegressionSuite({
    targets: ["desktop", "web"],
    runs: 2,
    scenarios: { async first() {}, async second() {} },
    async createRuntime() { throw new Error("Runtime unavailable"); },
    log: text => messages.push(text),
    draw: inOrder,
  });
  assert.equal(failures.length, 8);
  assert.ok(failures.every(failure => failure.phase === "setup"));
  assert.ok(messages.some(text => text.includes("NÃO PASSOU: 8 falha(s).")));
});
