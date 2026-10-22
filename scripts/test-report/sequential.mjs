import { spawn } from "node:child_process";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pathSegment, reportOptions, root, systemIdentity } from "./run.mjs";
import { buildDesktopBinary } from "../about-test/desktop-build.mjs";

function optionsForCommand(name, commandLine) {
  const match = /^node scripts\/test-report\/run\.mjs ([^\s]+) -- (.+)$/u.exec(commandLine);
  if (!match) throw new Error(`Cannot determine test report identity for ${name}: ${commandLine}`);
  const [, suite, runner] = match;
  const argumentsText = runner.match(/"[^"]*"|'[^']*'|[^\s]+/gu) ?? [];
  const argumentsList = argumentsText.map(argument => argument.trim().replace(/^["']|["']$/gu, ""));
  return reportOptions([suite, "--", ...argumentsList]);
}

export function commandRequiresDesktopRuntime(name, commandLine) {
  const target = optionsForCommand(name, commandLine).target;
  return target === "both" || target === "desktop";
}

export async function findPassedReport(name, commandLine, {
  directory = path.join(root, "tests-carteiro"),
  version,
  identity = systemIdentity(),
  architecture = process.arch,
} = {}) {
  const options = optionsForCommand(name, commandLine);
  const systemVersionSegment = identity.distribution
    ? pathSegment(`${identity.distribution.name}-${identity.systemVersion}`)
    : pathSegment(identity.systemVersion);
  const reportDirectory = path.join(directory, pathSegment(version), identity.platform,
    systemVersionSegment, options.suite.replaceAll(":", "-"), pathSegment(options.target),
    pathSegment(options.scenario), pathSegment(JSON.stringify(options.tags)));
  let files;
  try {
    files = (await readdir(reportDirectory)).filter(file => /^rodada-\d+\.json$/u.test(file)).sort();
  } catch (error) {
    if (error.code === "ENOENT") return undefined;
    throw error;
  }
  if (files.length) {
    try {
      await readFile(path.join(reportDirectory, ".running"));
      return undefined;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  if (!files.length) return undefined;

  const reports = [];
  for (const file of files) {
    try {
      reports.push(JSON.parse(await readFile(path.join(reportDirectory, file), "utf8")));
    } catch (error) {
      if (error instanceof SyntaxError) return undefined;
      throw error;
    }
  }
  const rounds = reports[0]?.rounds;
  const identityMatches = reports.every(report =>
    report && report.version === version && report.platform === identity.platform &&
    report.systemVersion === identity.systemVersion && report.architecture === architecture &&
    report.suite === options.suite &&
    report.target === options.target && report.scenario === options.scenario &&
    JSON.stringify(report.tags) === JSON.stringify(options.tags) &&
    report.status === "passed" && report.exitCode === 0 && !report.signal &&
    Number.isSafeInteger(report.round) && report.rounds === rounds,
  );
  if (!identityMatches || !Number.isSafeInteger(rounds) || rounds < 1 ||
    reports.length !== rounds || new Set(reports.map(report => report.round)).size !== rounds) {
    return undefined;
  }
  return { directory: reportDirectory, rounds };
}

export function sequentialPlan(scripts, platform = process.platform, scope = "all") {
  if (!["all", "private", "regression"].includes(scope)) {
    throw new Error(`Unknown sequential test scope: ${scope}`);
  }
  if (scope === "all") {
    const regressionIncludesPrivate = Object.entries(scripts).some(([name, command]) =>
      name.startsWith("test:regression:") && /\btest:private:[\w:-]+/u.test(command),
    );
    const aggregates = regressionIncludesPrivate
      ? ["test:regression:all"]
      : ["test:private:all", "test:regression:all"];
    return aggregates
      .filter(name => Object.hasOwn(scripts, name))
      .map(name => ({ name }));
  }
  const prefix = `test:${scope}:`;
  const aggregate = `${prefix}all`;
  return Object.keys(scripts)
    .filter(name => name.startsWith(prefix) && name !== aggregate &&
      !(scope === "regression" && name === "test:regression:master") &&
      !(scope === "private" && name === "test:private:reports"))
    .map(name => {
      const skipReason = name === "test:private:about:desktop-menu" && platform !== "darwin"
        ? "requires macOS"
        : name.endsWith(":windows-dialogs") && platform !== "win32"
          ? "requires Windows"
          : undefined;
      return { name, skip: Boolean(skipReason), skipReason };
    })
    .sort((a, b) => Number(a.name === aggregate) - Number(b.name === aggregate));
}

export function pnpmInvocation(pnpm, platform = process.platform) {
  const extension = path.extname(pnpm).toLowerCase();
  const executable = platform === "win32" ? extension === ".exe" : extension === "";
  return executable
    ? { command: pnpm, args: ["run"] }
    : { command: process.execPath, args: [pnpm, "run"] };
}

export const isAggregateCommand = name => name === "test:all" || name.endsWith(":all");

export async function runSequential(
  plan,
  execute,
  log = console.log,
  wasPreviouslyPassed = async () => false,
  { force = false } = {},
) {
  const results = [];
  for (const item of plan) {
    if (item.skip) {
      log(`SKIP ${item.name}: ${item.skipReason ?? "unsupported on this platform"}`);
      results.push({ name: item.name, status: "skipped" });
      continue;
    }
    try {
      if (!force && await wasPreviouslyPassed(item.name)) {
        log(`CACHED ${item.name}: matching report passed for this version and platform`);
        results.push({ name: item.name, status: "cached" });
        continue;
      }
    } catch (error) {
      log(`CACHE CHECK ERROR ${item.name}: ${error?.stack ?? String(error)}`);
    }
    log(force
      ? `RUN ${item.name}: forced execution (--force)`
      : `RUN ${item.name}: no complete passing report for this version and platform`);
    log(`START ${item.name}`);
    let outcome;
    try {
      outcome = await execute(item.name);
    } catch (error) {
      log(`ERROR ${item.name}: ${error?.stack ?? String(error)}`);
      outcome = { code: 1, signal: null };
    }
    const { code, signal } = outcome;
    const status = signal ? "interrupted" : code === 0 ? "passed" : "failed";
    results.push({ name: item.name, status, code, signal });
    log(`${status === "passed" ? "PASS" : "FAILED"} ${item.name} (exit=${code}, signal=${signal ?? "-"})`);
    if (signal) break;
  }
  log("\nResumo de todos os testes:");
  for (const item of results) log(`${item.status.toUpperCase()} ${item.name}`);
  log(`Total: ${results.length}; aprovados: ${results.filter(item => item.status === "passed").length}; já aprovados: ${results.filter(item => item.status === "cached").length}; falhas: ${results.filter(item => item.status === "failed").length}; ignorados: ${results.filter(item => item.status === "skipped").length}; interrompidos: ${results.filter(item => item.status === "interrupted").length}`);
  return results;
}

export async function runReportedPlan(plan, {
  scripts,
  version,
  execute,
  log = console.log,
  directory = path.join(root, "tests-carteiro"),
  identity = systemIdentity(),
  architecture = process.arch,
  force = false,
}) {
  return runSequential(plan, execute, log, async name => {
    if (isAggregateCommand(name)) return false;
    const previous = await findPassedReport(name, scripts[name], {
      directory, version, identity, architecture,
    });
    if (previous) log(`FOUND PASS ${name}: ${previous.rounds} round(s) at ${previous.directory}`);
    return Boolean(previous);
  }, { force });
}

async function main() {
  let scope = "all";
  let force = false;
  for (const argument of process.argv.slice(2)) {
    const match = /^--scope=(all|private|regression)$/.exec(argument);
    if (match) {
      scope = match[1];
    } else if (argument === "--force") {
      force = true;
    } else {
      throw new Error("Use --scope=all|private|regression and optionally --force; suite-specific options are not supported.");
    }
  }
  const pnpm = process.env.npm_execpath;
  if (!pnpm) throw new Error("Run this script through the pnpm test:all, test:private:all, or test:regression:all command.");
  const manifest = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
  const { scripts, version } = manifest;
  const plan = sequentialPlan(scripts, process.platform, scope);
  let desktopBinaryPromise;
  const results = await runReportedPlan(plan, {
    scripts,
    version,
    log: console.log,
    force,
    execute: async name => {
      let desktopEnvironment;
      if (!isAggregateCommand(name) && !process.env.CARTEIRO_DESKTOP_BINARY &&
        commandRequiresDesktopRuntime(name, scripts[name])) {
        desktopBinaryPromise ??= buildDesktopBinary({
          isolated: true,
          linuxTestDataDirectory: process.platform === "linux" ? "webview" : undefined,
        });
        const binary = await desktopBinaryPromise;
        desktopEnvironment = {
          ...process.env,
          CARTEIRO_DESKTOP_BINARY: binary,
          CARTEIRO_DESKTOP_ISOLATED: "1",
        };
      }
      return new Promise((resolve, reject) => {
        const invocation = pnpmInvocation(pnpm);
        const childArgs = [...invocation.args, name];
        if (force && isAggregateCommand(name)) childArgs.push("--force");
        const child = spawn(invocation.command, childArgs, {
          cwd: root, stdio: "inherit", ...(desktopEnvironment ? { env: desktopEnvironment } : {}),
        });
        let interrupted;
        const listeners = new Map(["SIGINT", "SIGTERM"].map(signal => {
          const listener = () => { interrupted = signal; child.kill(signal); };
          process.on(signal, listener);
          return [signal, listener];
        }));
        const cleanup = () => {
          for (const [signal, listener] of listeners) process.off(signal, listener);
        };
        child.once("error", error => { cleanup(); reject(error); });
        child.once("close", (code, signal) => {
          cleanup();
          resolve({ code, signal: interrupted ?? signal });
        });
      });
    },
  });
  const interrupted = results.find(item => item.status === "interrupted");
  process.exitCode = interrupted ? (interrupted.signal === "SIGINT" ? 130 : 143)
    : results.some(item => item.status === "failed") ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
