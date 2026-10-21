import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { pnpmInvocation, sequentialPlan, runSequential } from "./sequential.mjs";

test("all private and regression commands are selected without recursive aliases, with full regression last", async () => {
  const { scripts } = JSON.parse(await readFile(new URL("../../package.json", import.meta.url), "utf8"));
  const plan = sequentialPlan(scripts, "linux");
  assert.ok(plan.length > 30);
  assert.equal(plan.at(-1).name, "test:regression:all");
  assert.ok(!plan.some(item => ["test:all", "test:private:all"].includes(item.name)));
  assert.ok(!plan.some(item => item.name === "test:reports:readme"));
  assert.equal(plan.find(item => item.name === "test:private:about:desktop-menu").skip, true);
  assert.equal(sequentialPlan(scripts, "darwin").find(item => item.name === "test:private:about:desktop-menu").skip, false);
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

test("interruption stops remaining commands and launch errors are not hidden", async () => {
  const plan = [{ name: "first" }, { name: "last" }];
  const result = await runSequential(plan, async () => ({ code: null, signal: "SIGINT" }), () => {});
  assert.equal(result.length, 1);
  assert.equal(result[0].status, "interrupted");
  await assert.rejects(runSequential(plan, async () => { throw new Error("spawn failed"); }, () => {}), /spawn failed/);
});

test("CLI invokes every eligible pnpm command in manifest order and reports nonzero child results", async () => {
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
      await promisify(execFile)(process.execPath, [command], {
        env: { ...process.env, npm_execpath: pnpm },
      });
    } catch (error) {
      failure = error;
    }
    assert.equal(failure?.code, 1);
    const { scripts } = JSON.parse(await readFile(new URL("../../package.json", import.meta.url), "utf8"));
    const expected = sequentialPlan(scripts).filter(item => !item.skip).map(item => item.name);
    assert.deepEqual([...failure.stdout.matchAll(/^CHILD (.+)$/gm)].map(match => match[1]), expected);
    assert.match(failure.stdout, /FAILED test:private:about/);
    assert.match(failure.stdout, /PASS test:regression:all/);
    assert.match(failure.stdout, /Resumo de todos os testes/);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
