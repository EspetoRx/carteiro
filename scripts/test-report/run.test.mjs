import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { pathSegment, reportOptions, root, runReportedTests, systemIdentity } from "./run.mjs";
import { collectReports } from "./readme.mjs";

const base = ["test:private:fixture", "--", "--eval", "console.log('step one'); console.error('step two');"];
const silent = { write() {} };

async function fixture(run) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "carteiro-report-test-"));
  try {
    await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function files(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => entry.isDirectory()
    ? files(path.join(directory, entry.name)) : [path.join(directory, entry.name)]))).flat();
}

const settings = directory => ({ directory, version: "1.4.0", stdout: silent, stderr: silent });

test("report flags preserve runner options and validate tags and rounds", () => {
  const options = reportOptions([...base, "--runs=2", "--tag", "wsl", "--tag=ci", "--target=web"]);
  assert.equal(options.runs, 2);
  assert.deepEqual(options.tags, ["ci", "wsl"]);
  assert.equal(options.target, "web");
  assert.deepEqual(options.command, [...base.slice(2), "--target=web"]);
  assert.deepEqual(reportOptions(base).tags, ["default"]);
  assert.deepEqual(reportOptions([...base, "--force"]).command, [...base.slice(2), "--force"]);
  for (const flag of ["--runs=0", "--runs=-1", "--runs=1.5", "--runs=9007199254740992", "--tag=", "--tag"]) {
    assert.throws(() => reportOptions([...base, flag]));
  }
  assert.equal(reportOptions(["test:regression:all", "--", "runner", "--scenario=settings"]).scenario, "settings");
  assert.equal(reportOptions(["test:all", "--", "runner", "--scope=all"]).suite, "test:all");
  assert.equal(reportOptions(["test:private:fixture", "--", "--test", "fixture"]).target, "unit");
});

test("Linux reports distinguish WSL from native and include distribution name and version", () => {
  const osReleaseText = 'ID=ubuntu\nNAME="Ubuntu"\nVERSION_ID="24.04"\n';
  assert.deepEqual(systemIdentity({
    platform: "linux", release: "6.8.0-generic", wslDistroName: "", osReleaseText,
  }), {
    platform: "linux",
    systemVersion: "24.04",
    distribution: { id: "ubuntu", name: "Ubuntu", version: "24.04" },
  });
  assert.deepEqual(systemIdentity({
    platform: "linux", release: "5.15.153.1-microsoft-standard-WSL2", wslDistroName: "", osReleaseText,
  }), {
    platform: "linux-wsl",
    systemVersion: "24.04",
    distribution: { id: "ubuntu", name: "Ubuntu", version: "24.04" },
  });
  assert.equal(systemIdentity({
    platform: "linux", release: "6.8.0-generic", wslDistroName: "Ubuntu", osReleaseText,
  }).platform, "linux-wsl");
  assert.throws(() => systemIdentity({ platform: "linux", osReleaseText: "ID=ubuntu\n" }),
    /NAME and VERSION_ID/);
  assert.deepEqual(systemIdentity({ platform: "darwin", release: "24.5.0" }), {
    platform: "darwin", systemVersion: "24.5.0", distribution: null,
  });
  assert.deepEqual(systemIdentity({ platform: "win32", release: "10.0.26100" }), {
    platform: "win32", systemVersion: "10.0.26100", distribution: null,
  });
});

test("each round persists steps, stderr, environment and result while retaining terminal output", async () => fixture(async directory => {
  const output = [];
  const results = await runReportedTests(reportOptions([...base, "--runs=2", "--tag=mac"]),
    { ...settings(directory), stdout: { write: text => output.push(String(text)) } });
  assert.deepEqual(results.map(item => item.status), ["passed", "passed"]);
  const reports = await files(directory);
  assert.equal(reports.length, 6);
  for (const file of reports.filter(file => file.endsWith(".json"))) {
    const report = JSON.parse(await readFile(file, "utf8"));
    assert.equal(report.version, "1.4.0");
    const identity = systemIdentity();
    assert.equal(report.platform, identity.platform);
    assert.deepEqual(report.distribution, identity.distribution);
    assert.equal(report.systemVersion, identity.systemVersion);
    const reportPath = path.relative(directory, path.dirname(file)).split(path.sep);
    assert.ok(reportPath.includes(identity.platform));
    assert.ok(reportPath.includes(pathSegment(identity.distribution
      ? `${identity.distribution.name}-${identity.systemVersion}` : identity.systemVersion)));
    assert.equal(report.node, process.version);
    assert.deepEqual(report.tags, ["mac"]);
    assert.ok(report.durationMs >= 0);
    assert.ok(report.finishedAt);
    const log = await readFile(path.join(path.dirname(file), report.log), "utf8");
    assert.match(log, /\[stdout\] step one/);
    assert.match(log, /\[stderr\] step two/);
    assert.match(log, /\[result\].*"status":"passed"/);
    const summary = await readFile(path.join(path.dirname(file), report.summary), "utf8");
    assert.match(summary, /Resultado: APROVADO/);
    assert.match(summary, new RegExp(`Versão do sistema: ${identity.systemVersion}`));
    if (identity.distribution) {
      assert.match(summary, new RegExp(`Distribuição: ${identity.distribution.name} ${identity.distribution.version}`));
    }
    assert.match(summary, /Nenhuma falha\./);
  }
  assert.match(output.join(""), /step one/);
}));

test("a successful private aggregate is persisted with passed status", async () => fixture(async directory => {
  const options = reportOptions(["test:private:all", "--", "--eval", "console.log('PASS all private tests');"]);
  const [result] = await runReportedTests(options, settings(directory));
  assert.equal(result.status, "passed");
  const report = JSON.parse((await readFile((await files(directory)).find(file => file.endsWith(".json")), "utf8")));
  assert.equal(report.suite, "test:private:all");
  assert.equal(report.status, "passed");
  assert.equal(report.exitCode, 0);
}));

test("logs flush UTF-8 and unterminated output lines and remove terminal control sequences", async () => fixture(async directory => {
  const options = reportOptions(["test:private:fixture", "--", "--eval",
    "process.stdout.write('\\u001b[31mPASS 日本語\\u001b[0m'); process.stderr.write('last diagnostic');"]);
  await runReportedTests(options, settings(directory));
  const log = (await files(directory)).find(file => file.endsWith(".log"));
  const output = await readFile(log, "utf8");
  assert.match(output, /\[stdout\] PASS 日本語/);
  assert.match(output, /\[stderr\] last diagnostic/);
  assert.ok(!output.includes("\u001b["));
}));

test("same identity overwrites reports and removes stale rounds, preserving other versions and tags", async () => fixture(async directory => {
  const options = reportOptions([...base, "--runs=2"]);
  await runReportedTests(options, settings(directory));
  await runReportedTests(reportOptions([...base, "--tag=other"]), settings(directory));
  await runReportedTests(reportOptions(base), { ...settings(directory), version: "1.5.0" });
  const first = (await files(directory)).find(file => file.endsWith("rodada-001.log"));
  await writeFile(first, "OLD MARKER");
  await runReportedTests({ ...options, runs: 1 }, settings(directory));
  const current = await files(directory);
  assert.equal(current.length, 9);
  assert.ok(!current.some(file => file.includes("rodada-002")));
  for (const log of current.filter(file => file.endsWith(".log"))) {
    assert.ok(!(await readFile(log, "utf8")).includes("OLD MARKER"));
  }
}));

test("failures are reported without swallowing diagnostics or skipping subsequent rounds", async () => fixture(async directory => {
  const options = reportOptions(["test:regression:all", "--", "--eval",
    "console.error('FAILED action'); process.exitCode=7;", "--runs=2", "--tag=../../outside"]);
  const results = await runReportedTests(options, settings(directory));
  assert.deepEqual(results.map(item => [item.status, item.exitCode]), [["failed", 7], ["failed", 7]]);
  for (const file of await files(directory)) assert.ok(file.startsWith(`${directory}${path.sep}`));
  const log = (await files(directory)).find(file => file.endsWith(".log"));
  assert.match(await readFile(log, "utf8"), /FAILED action/);
  const summary = (await files(directory)).find(file => file.endsWith(".txt"));
  assert.match(await readFile(summary, "utf8"), /Resultado: REPROVADO/);
  assert.match(await readFile(summary, "utf8"), /FAILED action/);
}));

test("readable summaries list real successful steps and failures, and print their absolute paths", async () => fixture(async directory => {
  const output = [];
  const options = reportOptions(["test:private:about", "--", "--eval",
    "console.log('[web] PASS: modal opened'); console.error('Error: close timed out'); process.exitCode=1;"]);
  const [result] = await runReportedTests(options, {
    ...settings(directory), stdout: { write: text => output.push(String(text)) },
  });
  const summaryPath = (await files(directory)).find(file => file.endsWith(".txt"));
  const summary = await readFile(summaryPath, "utf8");
  assert.match(summary, /PASSOS APROVADOS \(1\)\n\[web\] PASS: modal opened/);
  assert.match(summary, /FALHAS INFORMADAS \(1\)\nError: close timed out/);
  assert.deepEqual(result.passedSteps, ["[web] PASS: modal opened"]);
  assert.deepEqual(result.failures, ["Error: close timed out"]);
  assert.ok(output.join("").includes(`Resumo: ${summaryPath}`));
}));

test("interrupts persist a result, stop future rounds and release the report lock", async () => fixture(async directory => {
  const signals = new EventEmitter();
  let sent = false;
  const options = reportOptions(["test:private:fixture", "--", "--eval",
    "console.log('ready'); setInterval(() => {}, 1000);", "--runs=2"]);
  const results = await runReportedTests(options, {
    ...settings(directory), signals,
    stdout: { write(text) {
      if (!sent && String(text).includes("ready\n")) { sent = true; signals.emit("SIGTERM"); }
    } },
  });
  assert.equal(results.length, 1);
  assert.equal(results[0].status, "interrupted");
  assert.equal(results[0].signal, "SIGTERM");
  assert.equal(signals.listenerCount("SIGTERM"), 0);
  assert.ok(!(await files(directory)).some(file => file.endsWith(".running")));
}));

test("concurrent writes to the same report identity fail explicitly without corrupting the active report", async () => fixture(async directory => {
  const signals = new EventEmitter();
  let ready;
  const started = new Promise(resolve => { ready = resolve; });
  const options = reportOptions(["test:private:fixture", "--", "--eval",
    "console.log('ready'); setInterval(() => {}, 1000);"]);
  const active = runReportedTests(options, {
    ...settings(directory), signals,
    stdout: { write(text) { if (String(text).includes("ready\n")) ready(); } },
  });
  try {
    await started;
    const [report] = await collectReports(directory);
    assert.equal(report.status, "running");
    assert.deepEqual(report.passedSteps, []);
    assert.deepEqual(report.failures, []);
    const persisted = JSON.parse(await readFile((await files(directory)).find(file => file.endsWith(".json")), "utf8"));
    assert.deepEqual(persisted.passedSteps, []);
    assert.deepEqual(persisted.failures, []);
    await assert.rejects(runReportedTests(options, settings(directory)), /Another run may be active/);
  } finally {
    signals.emit("SIGTERM");
    await active;
  }
  assert.ok(!(await files(directory)).some(file => file.endsWith(".running")));
}));

test("Windows report runner removes locks from exited processes and preserves active locks", async () => fixture(async directory => {
  const options = reportOptions(base);
  const identity = systemIdentity({ platform: "win32" });
  const destination = path.join(directory, pathSegment("1.4.0"), identity.platform,
    pathSegment(identity.systemVersion), options.suite.replaceAll(":", "-"),
    pathSegment(options.target), pathSegment(options.scenario),
    pathSegment(JSON.stringify(options.tags)));
  await mkdir(destination, { recursive: true });

  const exitedProcess = spawn(process.execPath, ["-e", ""]);
  const exitedPid = exitedProcess.pid;
  assert.ok(exitedPid);
  await new Promise((resolve, reject) => {
    exitedProcess.once("error", reject);
    exitedProcess.once("close", resolve);
  });
  const lockPath = path.join(destination, ".running");
  await writeFile(lockPath, `${exitedPid}\n`);

  const [result] = await runReportedTests(options, { ...settings(directory), platform: "win32" });
  assert.equal(result.status, "passed");
  assert.ok(!(await files(directory)).some(file => file.endsWith(".running")));

  await writeFile(lockPath, `${process.pid}\n`);
  await assert.rejects(
    runReportedTests(options, { ...settings(directory), platform: "win32" }),
    /Another run may be active/,
  );
  assert.equal(await readFile(lockPath, "utf8"), `${process.pid}\n`);
}));

test("Linux report runner removes locks from exited processes and preserves active locks", async () => fixture(async directory => {
  const options = reportOptions(base);
  const osReleaseText = 'ID=ubuntu\nNAME="Ubuntu"\nVERSION_ID="24.04"\n';
  const identity = systemIdentity({ platform: "linux", osReleaseText });
  const configuration = { ...settings(directory), platform: "linux", osReleaseText };
  const destination = path.join(directory, pathSegment("1.4.0"), identity.platform,
    pathSegment(`${identity.distribution.name}-${identity.systemVersion}`),
    options.suite.replaceAll(":", "-"), pathSegment(options.target),
    pathSegment(options.scenario), pathSegment(JSON.stringify(options.tags)));
  await mkdir(destination, { recursive: true });

  const exitedProcess = spawn(process.execPath, ["-e", ""]);
  const exitedPid = exitedProcess.pid;
  assert.ok(exitedPid);
  await new Promise((resolve, reject) => {
    exitedProcess.once("error", reject);
    exitedProcess.once("close", resolve);
  });
  const lockPath = path.join(destination, ".running");
  await writeFile(lockPath, `${exitedPid}\n`);

  const [result] = await runReportedTests(options, configuration);
  assert.equal(result.status, "passed");
  assert.ok(!(await files(directory)).some(file => file.endsWith(".running")));

  await writeFile(lockPath, `${process.pid}\n`);
  await assert.rejects(
    runReportedTests(options, configuration),
    /Another run may be active/,
  );
  assert.equal(await readFile(lockPath, "utf8"), `${process.pid}\n`);
}));

test("reports suite creates and refreshes the dashboard after every round's final result, even on failure", async () => fixture(async workspace => {
  const directory = path.join(workspace, "tests-carteiro");
  const identity = systemIdentity();
  const wslDirectories = { ubuntu: "linux-wsl-ubuntu", arch: "linux-wsl-arch" };
  const platformDirectory = identity.platform === "linux-wsl"
    ? wslDirectories[identity.distribution.id] ?? "linux-wsl"
    : { darwin: "macos", linux: "linux", win32: "windows" }[identity.platform];
  const coverage = path.join(workspace, "docs/markdown/testing/coverage", platformDirectory);
  const configuration = { ...settings(directory), cwd: workspace };
  const options = reportOptions(["test:private:reports", "--", "--eval", "console.log('PASS first');", "--runs=2"]);
  await runReportedTests(options, configuration);
  const firstReadme = await readFile(path.join(workspace, "README.md"), "utf8");
  assert.match(firstReadme, /1 relatórios/);
  assert.match(firstReadme, /Execuções aprovadas: 100\.0%\*\* \(1\/1\)/);
  assert.match(await readFile(path.join(coverage, "steps.md"), "utf8"), /PASS first/);
  assert.doesNotMatch(await readFile(path.join(coverage, "summary.md"), "utf8"), /running/);

  await runReportedTests({
    ...options, runs: 1, command: ["--eval", "console.error('Error: latest'); process.exitCode=7;"],
  }, configuration);
  const readme = await readFile(path.join(workspace, "README.md"), "utf8");
  assert.match(readme, /1 relatórios/);
  assert.match(readme, /Execuções aprovadas: 0\.0%\*\* \(0\/1\)/);
  const summary = await readFile(path.join(coverage, "summary.md"), "utf8");
  assert.match(summary, /failed/);
  assert.doesNotMatch(summary, /passed|running/);
  const steps = await readFile(path.join(coverage, "steps.md"), "utf8");
  assert.match(steps, /Error: latest/);
  assert.doesNotMatch(steps, /PASS first/);
}));

test("dashboard generation errors fail explicitly after the reports suite result is persisted", async () => fixture(async workspace => {
  const directory = path.join(workspace, "tests-carteiro");
  await writeFile(path.join(workspace, "README.md"), "<!-- test-dashboard:start -->");
  await assert.rejects(runReportedTests(
    reportOptions(["test:private:reports", "--", "--eval", "console.log('PASS step');"]),
    { ...settings(directory), cwd: workspace },
  ), /exatamente um par/);
  const report = (await files(directory)).find(file => file.endsWith(".json"));
  assert.equal(JSON.parse(await readFile(report, "utf8")).status, "passed");
  assert.ok(!(await files(directory)).some(file => file.endsWith(".running")));
}));

test("every public private/regression command goes through the report runner", async () => {
  const { scripts } = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
  const commands = Object.entries(scripts).filter(([name]) => /^test:(private|regression):/.test(name));
  assert.ok(commands.length > 30);
  for (const [name, command] of commands) {
    assert.ok(command.startsWith(`node scripts/test-report/run.mjs ${name} -- `), name);
  }
});
