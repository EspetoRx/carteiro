import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { findPassedReport, isAggregateCommand, pnpmInvocation, sequentialPlan, runSequential } from "./sequential.mjs";
import { pathSegment } from "./run.mjs";

test("private, regression and combined aggregates select disjoint command groups", async () => {
  const { scripts } = JSON.parse(await readFile(new URL("../../package.json", import.meta.url), "utf8"));
  const privatePlan = sequentialPlan(scripts, "linux", "private");
  const regressionPlan = sequentialPlan(scripts, "linux", "regression");
  const combinedPlan = sequentialPlan(scripts, "linux", "all");
  assert.ok(privatePlan.length > 20);
  assert.ok(privatePlan.every(item => item.name.startsWith("test:private:")));
  assert.ok(regressionPlan.every(item => item.name.startsWith("test:regression:")));
  assert.equal(regressionPlan.at(-1).name, "test:regression:master");
  assert.deepEqual(combinedPlan.map(item => item.name), ["test:private:all", "test:regression:all"]);
  assert.deepEqual(sequentialPlan({
    "test:private:all": "private aggregate",
    "test:regression:all": "regression aggregate",
    "test:regression:one": "pnpm run test:private:requests",
  }, "linux", "all").map(item => item.name), ["test:regression:all"]);
  assert.ok(!privatePlan.some(item => item.name === "test:private:all"));
  assert.ok(!regressionPlan.some(item => item.name === "test:regression:all"));
  assert.ok(!privatePlan.some(item => item.name === "test:reports:readme"));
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

    await writeReport(2, "failed");
    assert.equal(await findPassedReport(name, script, { directory, version, identity }), undefined,
      "Any failed round prevents caching");
    await writeReport(2, "passed", { version: "9.8.6" });
    assert.equal(await findPassedReport(name, script, { directory, version, identity }), undefined,
      "Reports from another application version must not be reused");
    await writeReport(2, "passed", { platform: "linux" });
    assert.equal(await findPassedReport(name, script, { directory, version, identity }), undefined,
      "Reports from another platform must not be reused");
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
    const pnpm = path.join(directory, "pnpm");
    await writeFile(pnpm, `#!/usr/bin/env node
      const name = process.argv[3];
      if (process.argv[2] !== "run") throw new Error("Expected pnpm run");
      console.log("CHILD " + name);
      process.exitCode = name === "test:private:about" ? 1 : 0;
    `);
    await chmod(pnpm, 0o755);
    const command = fileURLToPath(new URL("./sequential.mjs", import.meta.url));
    let failure;
    try {
      await promisify(execFile)(process.execPath, [command, "--scope=private"], {
        env: { ...process.env, npm_execpath: pnpm },
      });
    } catch (error) {
      failure = error;
    }
    assert.equal(failure?.code, 1);
    const { scripts } = JSON.parse(await readFile(new URL("../../package.json", import.meta.url), "utf8"));
    const expected = sequentialPlan(scripts, process.platform, "private")
      .filter(item => !item.skip).map(item => item.name);
    assert.deepEqual([...failure.stdout.matchAll(/^CHILD (.+)$/gm)].map(match => match[1]), expected);
    assert.match(failure.stdout, /FAILED test:private:about/);
    assert.match(failure.stdout, /PASS test:private:workspaces:windows-dialogs|SKIP test:private:workspaces:windows-dialogs/);
    assert.doesNotMatch(failure.stdout, /CHILD test:regression:/);
    assert.match(failure.stdout, /Resumo de todos os testes/);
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
