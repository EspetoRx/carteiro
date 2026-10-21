import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import {
  commandRequiresDesktopRuntime,
  findPassedReport,
  isAggregateCommand,
  pnpmInvocation,
  runReportedPlan,
  sequentialPlan,
  runSequential,
} from "./sequential.mjs";
import { pathSegment, reportOptions } from "./run.mjs";

test("private, regression and combined aggregates select disjoint command groups", async () => {
  const { scripts } = JSON.parse(await readFile(new URL("../../package.json", import.meta.url), "utf8"));
  const privatePlan = sequentialPlan(scripts, "linux", "private");
  const regressionPlan = sequentialPlan(scripts, "linux", "regression");
  const combinedPlan = sequentialPlan(scripts, "linux", "all");
  assert.ok(privatePlan.length > 20);
  assert.ok(privatePlan.every(item => item.name.startsWith("test:private:")));
  assert.ok(regressionPlan.every(item => item.name.startsWith("test:regression:")));
  assert.ok(!regressionPlan.some(item => item.name === "test:regression:master"),
    "The full master suite must not duplicate the focused regression scenarios");
  assert.ok(Object.hasOwn(scripts, "test:regression:master"),
    "The master regression remains available as a direct command");
  assert.ok(regressionPlan.every(item => item.name !== "test:regression:all"));
  assert.deepEqual(combinedPlan.map(item => item.name), ["test:private:all", "test:regression:all"]);
  assert.deepEqual(sequentialPlan({
    "test:private:all": "private aggregate",
    "test:regression:all": "regression aggregate",
    "test:regression:one": "pnpm run test:private:requests",
  }, "linux", "all").map(item => item.name), ["test:regression:all"]);
  assert.ok(!privatePlan.some(item => item.name === "test:private:all"));
  assert.ok(!regressionPlan.some(item => item.name === "test:regression:all"));
  assert.equal(commandRequiresDesktopRuntime("test:private:about", scripts["test:private:about"]), true);
  assert.equal(commandRequiresDesktopRuntime("test:private:about:unit", scripts["test:private:about:unit"]), false);
  assert.ok(!privatePlan.some(item => item.name === "test:reports:readme"));
  assert.ok(!privatePlan.some(item => item.name === "test:private:reports"),
    "Private aggregate must not run the reporting test suite");
  assert.ok(Object.hasOwn(scripts, "test:private:reports"),
    "The reporting test remains available as an explicit command");
  assert.equal(privatePlan.find(item => item.name === "test:private:about:desktop-menu").skip, true);
  assert.equal(sequentialPlan(scripts, "darwin", "private")
    .find(item => item.name === "test:private:about:desktop-menu").skip, false);
  assert.equal(privatePlan.find(item => item.name === "test:private:requests:windows-dialogs").skip, true);
  assert.equal(privatePlan.find(item => item.name === "test:private:requests:windows-dialogs").skipReason, "requires Windows");
  assert.equal(sequentialPlan(scripts, "win32", "private")
    .find(item => item.name === "test:private:requests:windows-dialogs").skip, false);
  assert.throws(() => sequentialPlan(scripts, "win32", "unknown"), /Unknown sequential test scope/);
});

test("commands run one at a time and failures do not prevent later commands", async () => {
  let active = 0;
  const calls = [];
  const result = await runSequential([
    { name: "first" }, { name: "unsupported", skip: true }, { name: "second" }, { name: "last" },
  ], async name => {
    assert.equal(active++, 0);
    calls.push(name);
    await new Promise(resolve => setTimeout(resolve, 5));
    active--;
    return { code: name === "second" ? 1 : 0, signal: null };
  }, () => {});
  assert.deepEqual(calls, ["first", "second", "last"]);
  assert.deepEqual(result.map(item => item.status), ["passed", "skipped", "failed", "passed"]);
});

test("only complete passing reports for the exact version and platform are cached", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "carteiro-sequential-cache-test-"));
  const version = "9.8.7-test";
  const otherArchitecture = process.arch === "arm64" ? "x64" : "arm64";
  const identity = { platform: "win32", systemVersion: "10.0.19045", distribution: null };
  const name = "test:private:workspaces:windows-dialogs";
  const script = "node scripts/test-report/run.mjs test:private:workspaces:windows-dialogs -- scripts/workspaces-test/windows-file-dialogs.mjs";
  const reportDirectory = path.join(directory, pathSegment(version), identity.platform,
    pathSegment(identity.systemVersion), "test-private-workspaces-windows-dialogs",
    pathSegment("both"), pathSegment("all"), pathSegment(JSON.stringify(["default"])));
  async function writeReport(round, status = "passed", overrides = {}) {
    await mkdir(reportDirectory, { recursive: true });
    await writeFile(path.join(reportDirectory, `rodada-${String(round).padStart(3, "0")}.json`),
      JSON.stringify({
        version, platform: identity.platform, systemVersion: identity.systemVersion,
        architecture: process.arch,
        suite: name, target: "both", scenario: "all", tags: ["default"],
        status, exitCode: status === "passed" ? 0 : 1, signal: null,
        round, rounds: 2, ...overrides,
      }));
  }
  try {
    assert.equal(await findPassedReport(name, script, { directory, version, identity }), undefined);
    await writeReport(1);
    assert.equal(await findPassedReport(name, script, { directory, version, identity }), undefined,
      "An incomplete multi-round report must run again");
    await writeReport(2);
    assert.deepEqual(await findPassedReport(name, script, { directory, version, identity }), {
      directory: reportDirectory, rounds: 2,
    });

    await writeFile(path.join(reportDirectory, ".running"), "1234\n");
    assert.equal(await findPassedReport(name, script, { directory, version, identity }), undefined,
      "An active report lock must prevent reusing a previous passing report");
    await rm(path.join(reportDirectory, ".running"));

    await writeReport(2, "failed");
    assert.equal(await findPassedReport(name, script, { directory, version, identity }), undefined,
      "Any failed round prevents caching");
    await writeReport(2, "running", { exitCode: null });
    assert.equal(await findPassedReport(name, script, { directory, version, identity }), undefined,
      "An interrupted running report must be executed again");
    await writeReport(2, "passed", { version: "9.8.6" });
    assert.equal(await findPassedReport(name, script, { directory, version, identity }), undefined,
      "Reports from another application version must not be reused");
    await writeReport(2, "passed", { platform: "linux" });
    assert.equal(await findPassedReport(name, script, { directory, version, identity }), undefined,
      "Reports from another platform must not be reused");
    await writeReport(2, "passed", { architecture: otherArchitecture });
    assert.equal(await findPassedReport(name, script, { directory, version, identity }), undefined,
      "Reports from another architecture must not be reused");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("pnpm launchers use the native executable or Node according to platform", () => {
  assert.deepEqual(pnpmInvocation("C:\\tools\\pnpm.exe", "win32"), {
    command: "C:\\tools\\pnpm.exe", args: ["run"],
  });
  assert.deepEqual(pnpmInvocation("C:\\tools\\pnpm.cjs", "win32"), {
    command: process.execPath, args: ["C:\\tools\\pnpm.cjs", "run"],
  });
  assert.deepEqual(pnpmInvocation("/usr/local/bin/pnpm", "linux"), {
    command: "/usr/local/bin/pnpm", args: ["run"],
  });
  assert.deepEqual(pnpmInvocation("/usr/local/lib/pnpm.cjs", "linux"), {
    command: process.execPath, args: ["/usr/local/lib/pnpm.cjs", "run"],
  });
});

test("interruption stops remaining commands and launch errors are reported without stopping later commands", async () => {
  const plan = [{ name: "first" }, { name: "last" }];
  const result = await runSequential(plan, async () => ({ code: null, signal: "SIGINT" }), () => {});
  assert.equal(result.length, 1);
  assert.equal(result[0].status, "interrupted");
  const messages = [];
  const calls = [];
  const resilient = await runSequential(plan, async name => {
    calls.push(name);
    if (name === "first") throw new Error("spawn failed");
    return { code: 0, signal: null };
  }, message => messages.push(message));
  assert.deepEqual(calls, ["first", "last"]);
  assert.deepEqual(resilient.map(item => item.status), ["failed", "passed"]);
  assert.ok(messages.some(message => message.includes("ERROR first:") && message.includes("spawn failed")));
});

test("previously passing tests are skipped and unresolved tests still execute", async () => {
  const calls = [];
  const messages = [];
  const results = await runSequential([
    { name: "cached" }, { name: "needs-rerun" },
  ], async name => {
    calls.push(name);
    return { code: 0, signal: null };
  }, message => messages.push(message), async name => name === "cached");
  assert.deepEqual(calls, ["needs-rerun"]);
  assert.deepEqual(results.map(result => result.status), ["cached", "passed"]);
  assert.ok(messages.some(message => message.startsWith("CACHED cached:")));
  assert.ok(messages.some(message => message.startsWith("RUN needs-rerun:")));
});

test("aggregate reruns only missing, failed, and running tests", async () => {
  const plan = ["passed", "missing", "failed", "running"].map(name => ({ name }));
  const reportStates = new Map([
    ["passed", "passed"],
    ["failed", "failed"],
    ["running", "running"],
  ]);
  const executed = [];
  const results = await runSequential(plan, async name => {
    executed.push(name);
    return { code: 0, signal: null };
  }, () => {}, async name => reportStates.get(name) === "passed");

  assert.deepEqual(executed, ["missing", "failed", "running"]);
  assert.deepEqual(results.map(result => result.status), ["cached", "passed", "passed", "passed"]);
  assert.ok(results.every(result => result.status !== "failed"));
});

test("private and regression aggregates cache passed suites normally and rerun them with force", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "carteiro-aggregate-cache-"));
  const version = "9.8.7-test";
  const identity = { platform: "win32", systemVersion: "10.0.19045", distribution: null };
  const names = ["passed", "failed", "running", "missing"];
  async function writeReport(scope, name, status) {
    const suite = `test:${scope}:${name}`;
    const options = reportOptions([suite, "--", "--test", `${name}.test.mjs`]);
    const reportDirectory = path.join(directory, pathSegment(version), identity.platform,
      pathSegment(identity.systemVersion), suite.replaceAll(":", "-"),
      pathSegment(options.target), pathSegment(options.scenario),
      pathSegment(JSON.stringify(options.tags)));
    await mkdir(reportDirectory, { recursive: true });
    await writeFile(path.join(reportDirectory, "rodada-001.json"), JSON.stringify({
      version, platform: identity.platform, systemVersion: identity.systemVersion,
      architecture: process.arch, suite, target: options.target, scenario: options.scenario,
      tags: options.tags, status, exitCode: status === "passed" ? 0 : 1, signal: null,
      round: 1, rounds: 1,
    }));
  }

  try {
    for (const scope of ["private", "regression"]) {
      const scripts = Object.fromEntries(names.map(name => [
        `test:${scope}:${name}`,
        `node scripts/test-report/run.mjs test:${scope}:${name} -- --test ${name}.test.mjs`,
      ]));
      const plan = names.map(name => ({ name: `test:${scope}:${name}` }));
      await writeReport(scope, "passed", "passed");
      await writeReport(scope, "failed", "failed");
      await writeReport(scope, "running", "running");

      for (const force of [false, true]) {
        const executed = [];
        const results = await runReportedPlan(plan, {
          scripts, version, directory, identity, force,
          log() {},
          async execute(name) {
            executed.push(name);
            return { code: 0, signal: null };
          },
        });

        assert.deepEqual(executed, force
          ? names.map(name => `test:${scope}:${name}`)
          : [`test:${scope}:failed`, `test:${scope}:running`, `test:${scope}:missing`]);
        assert.deepEqual(results.map(result => result.status), force
          ? names.map(() => "passed")
          : ["cached", "passed", "passed", "passed"]);
      }
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("--force executes commands with passing reports instead of using the cache", async () => {
  const calls = [];
  const results = await runSequential([{ name: "previously-passed" }], async name => {
    calls.push(name);
    return { code: 0, signal: null };
  }, () => {}, async () => true, { force: true });
  assert.deepEqual(calls, ["previously-passed"]);
  assert.deepEqual(results.map(result => result.status), ["passed"]);
});

test("CLI runs only private commands in manifest order and keeps going after failures", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "carteiro-sequential-test-"));
  try {
    const { scripts, version } = JSON.parse(await readFile(new URL("../../package.json", import.meta.url), "utf8"));
    const planned = sequentialPlan(scripts, process.platform, "private").filter(item => !item.skip);
    const expected = [];
    for (const item of planned) {
      if (!await findPassedReport(item.name, scripts[item.name], { version })) expected.push(item.name);
    }
    const failingName = expected[0] ?? "";
    const pnpm = path.join(directory, "pnpm");
    await writeFile(pnpm, `#!/usr/bin/env node
      const name = process.argv[3];
      if (process.argv[2] !== "run") throw new Error("Expected pnpm run");
      console.log("CHILD " + name);
      process.exitCode = name === process.env.FAIL_TEST_NAME ? 1 : 0;
    `);
    await chmod(pnpm, 0o755);
    const command = fileURLToPath(new URL("./sequential.mjs", import.meta.url));
    let failure;
    let output;
    try {
      const result = await promisify(execFile)(process.execPath, [command, "--scope=private"], {
        env: {
          ...process.env,
          npm_execpath: pnpm,
          CARTEIRO_DESKTOP_BINARY: path.join(directory, "test-binary"),
          CARTEIRO_DESKTOP_ISOLATED: "1",
          FAIL_TEST_NAME: failingName,
        },
      });
      output = result.stdout;
    } catch (error) {
      failure = error;
      output = error.stdout;
    }
    assert.equal(failure?.code, expected.length ? 1 : undefined);
    assert.deepEqual([...output.matchAll(/^CHILD (.+)$/gm)].map(match => match[1]), expected);
    if (expected.length) {
      assert.match(output, new RegExp(`FAILED ${expected[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
    }
    assert.doesNotMatch(output, /CHILD test:regression:/);
    assert.doesNotMatch(output, /CHILD test:private:reports/);
    assert.match(output, /Resumo de todos os testes/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("private aggregate CLI starts only suites without a passing report", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "carteiro-sequential-cache-cli-"));
  try {
    const pnpm = path.join(directory, "pnpm.cjs");
    await writeFile(pnpm, `
      for (const name of process.argv.slice(3)) console.log("CHILD " + name);
    `);
    const { scripts, version } = JSON.parse(await readFile(new URL("../../package.json", import.meta.url), "utf8"));
    const expected = [];
    for (const item of sequentialPlan(scripts, process.platform, "private").filter(item => !item.skip)) {
      if (!await findPassedReport(item.name, scripts[item.name], { version })) expected.push(item.name);
    }
    const command = fileURLToPath(new URL("./sequential.mjs", import.meta.url));
    const { stdout } = await promisify(execFile)(process.execPath, [command, "--scope=private"], {
      env: {
        ...process.env,
        npm_execpath: pnpm,
        CARTEIRO_DESKTOP_BINARY: path.join(directory, "test-binary"),
        CARTEIRO_DESKTOP_ISOLATED: "1",
      },
    });

    assert.deepEqual([...stdout.matchAll(/^CHILD (.+)$/gm)].map(match => match[1]), expected);
    for (const item of sequentialPlan(scripts, process.platform, "private").filter(item => !item.skip)) {
      if (await findPassedReport(item.name, scripts[item.name], { version })) {
        assert.match(stdout, new RegExp(`CACHED ${item.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:`));
        assert.doesNotMatch(stdout, new RegExp(`CHILD ${item.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:\\r?\\n|$)`));
      }
    }
    assert.doesNotMatch(stdout, /CHILD test:private:reports/);
    assert.doesNotMatch(stdout, /CHILD test:private:all/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("test:all invokes the private and regression aggregates once and continues after private failure", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "carteiro-sequential-all-test-"));
  try {
    const pnpm = path.join(directory, "pnpm");
    await writeFile(pnpm, `#!/usr/bin/env node
      const name = process.argv[3];
      if (process.argv[2] !== "run") throw new Error("Expected pnpm run");
      console.log("CHILD " + name + " " + process.argv.slice(4).join(" "));
      process.exitCode = name === "test:private:all" ? 1 : 0;
    `);
    await chmod(pnpm, 0o755);
    const command = fileURLToPath(new URL("./sequential.mjs", import.meta.url));
    let failure;
    try {
      await promisify(execFile)(process.execPath, [command, "--scope=all", "--force"], {
        env: { ...process.env, npm_execpath: pnpm },
      });
    } catch (error) {
      failure = error;
    }
    assert.equal(failure?.code, 1);
    assert.deepEqual([...failure.stdout.matchAll(/^CHILD (.+)$/gm)].map(match => match[1]), [
      "test:private:all --force", "test:regression:all --force",
    ]);
    assert.match(failure.stdout, /FAILED test:private:all/);
    assert.match(failure.stdout, /PASS test:regression:all/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("aggregate commands are never treated as cached test results", async () => {
  assert.equal(isAggregateCommand("test:all"), true);
  assert.equal(isAggregateCommand("test:private:all"), true);
  assert.equal(isAggregateCommand("test:regression:all"), true);
  assert.equal(isAggregateCommand("test:private:requests"), false);
  assert.equal(isAggregateCommand("test:regression:workspaces"), false);
});
