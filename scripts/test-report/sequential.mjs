import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { root } from "./run.mjs";

export function sequentialPlan(scripts, platform = process.platform) {
  return Object.keys(scripts)
    .filter(name => /^test:(private|regression):/.test(name) && name !== "test:private:all")
    .map(name => ({
      name,
      skip: name === "test:private:about:desktop-menu" && platform !== "darwin",
    }))
    .sort((a, b) => Number(a.name === "test:regression:all") - Number(b.name === "test:regression:all"));
}

export function pnpmInvocation(pnpm, platform = process.platform) {
  const extension = path.extname(pnpm).toLowerCase();
  const executable = platform === "win32" ? extension === ".exe" : extension === "";
  return executable
    ? { command: pnpm, args: ["run"] }
    : { command: process.execPath, args: [pnpm, "run"] };
}

export async function runSequential(plan, execute, log = console.log) {
  const results = [];
  for (const item of plan) {
    if (item.skip) {
      log(`SKIP ${item.name}: requires macOS`);
      results.push({ name: item.name, status: "skipped" });
      continue;
    }
    log(`START ${item.name}`);
    const { code, signal } = await execute(item.name);
    const status = signal ? "interrupted" : code === 0 ? "passed" : "failed";
    results.push({ name: item.name, status, code, signal });
    log(`${status === "passed" ? "PASS" : "FAILED"} ${item.name} (exit=${code}, signal=${signal ?? "-"})`);
    if (signal) break;
  }
  log("\nResumo de todos os testes:");
  for (const item of results) log(`${item.status.toUpperCase()} ${item.name}`);
  log(`Total: ${results.length}; aprovados: ${results.filter(item => item.status === "passed").length}; falhas: ${results.filter(item => item.status === "failed").length}; ignorados: ${results.filter(item => item.status === "skipped").length}; interrompidos: ${results.filter(item => item.status === "interrupted").length}`);
  return results;
}

async function main() {
  if (process.argv.length > 2) throw new Error("Use only --runs and --tag through pnpm test:all; suite-specific options are not supported.");
  const pnpm = process.env.npm_execpath;
  if (!pnpm) throw new Error("Run this script through pnpm test:all.");
  const { scripts } = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
  const results = await runSequential(sequentialPlan(scripts), name => new Promise((resolve, reject) => {
    const invocation = pnpmInvocation(pnpm);
    const child = spawn(invocation.command, [...invocation.args, name], { cwd: root, stdio: "inherit" });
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
    child.once("close", (code, signal) => { cleanup(); resolve({ code, signal: interrupted ?? signal }); });
  }));
  const interrupted = results.find(item => item.status === "interrupted");
  process.exitCode = interrupted ? (interrupted.signal === "SIGINT" ? 130 : 143)
    : results.some(item => item.status === "failed") ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error); process.exitCode = 1; });
}
