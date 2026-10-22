import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, mkdirSync, openSync, readFileSync, readdirSync, unlinkSync, writeFileSync, writeSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { stripVTControlCharacters } from "node:util";
import { updateTestDashboard } from "./readme.mjs";

export const root = fileURLToPath(new URL("../../", import.meta.url));

export function reportOptions(args) {
  const [suite, ...input] = args;
  if (!(/^(?:test:all|test:(?:private|regression):[\w:-]+)$/u.test(suite ?? "")) || input.shift() !== "--") {
    throw new Error("Expected a test suite name followed by -- and Node runner arguments.");
  }
  let runs = 1;
  const tags = [];
  const command = [];
  for (let index = 0; index < input.length; index++) {
    const argument = input[index];
    const match = /^--(tag|runs)(?:=(.*))?$/.exec(argument);
    if (!match) {
      command.push(argument);
      continue;
    }
    const value = match[2] ?? input[++index];
    if (match[1] === "runs") {
      if (!/^[1-9]\d*$/.test(value ?? "") || !Number.isSafeInteger(Number(value))) {
        throw new Error("--runs must be a positive safe integer.");
      }
      runs = Number(value);
    } else {
      if (!value?.trim() || value.startsWith("--")) throw new Error("--tag must be non-empty.");
      tags.push(value.trim());
    }
  }
  if (!command.length) throw new Error("A Node test runner is required.");
  const option = name => command.findLast(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  const target = option("target") ?? (command.includes("--test") ? "unit"
    : /desktop|collections-visual/.test(command[0]) ? "desktop" : "both");
  return { suite, command, runs, target, scenario: option("scenario") ?? "all",
    tags: [...new Set(tags.length ? tags : ["default"])].sort() };
}

export function pathSegment(value) {
  const readable = value.normalize("NFKD").replace(/[^a-zA-Z0-9_.-]+/g, "-")
    .replace(/^-+|-+$/g, "").slice(0, 60) || "value";
  const digest = createHash("sha256").update(value).digest("hex").slice(0, 12);
  return `${readable}-${digest}`;
}

export function systemIdentity({
  platform = process.platform,
  release = os.release(),
  wslDistroName = process.env.WSL_DISTRO_NAME,
  osReleaseText,
} = {}) {
  if (platform !== "linux") return { platform, systemVersion: release, distribution: null };

  const osRelease = osReleaseText ?? readFileSync("/etc/os-release", "utf8");
  const values = Object.fromEntries(osRelease.split(/\r?\n/u).flatMap(line => {
    const match = /^([A-Z_]+)=(.*)$/u.exec(line);
    if (!match) return [];
    const value = match[2];
    return [[match[1], /^["'].*["']$/u.test(value)
      ? value.slice(1, -1).replace(/\\(["\\])/gu, "$1")
      : value]];
  }));
  const { ID, NAME, VERSION_ID } = values;
  if (!NAME || !VERSION_ID) {
    throw new Error("Linux distribution NAME and VERSION_ID must be available in /etc/os-release.");
  }

  return {
    platform: wslDistroName || /microsoft/iu.test(release) ? "linux-wsl" : "linux",
    systemVersion: VERSION_ID,
    distribution: { id: ID ?? NAME, name: NAME, version: VERSION_ID },
  };
}

function removeStaleLock(lockPath) {
  let owner;
  try {
    owner = readFileSync(lockPath, "utf8").trim();
  } catch (error) {
    if (error.code === "ENOENT") return true;
    throw error;
  }
  if (!/^[1-9]\d*$/u.test(owner)) return false;

  try {
    process.kill(Number(owner), 0);
    return false;
  } catch (error) {
    if (error.code !== "ESRCH") return false;
  }

  try {
    unlinkSync(lockPath);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return true;
    throw error;
  }
}

function readableSummary(metadata, passed, failed) {
  const statuses = { running: "Em execução", passed: "APROVADO", failed: "REPROVADO", interrupted: "INTERROMPIDO" };
  return [
    `Teste: ${metadata.suite}`,
    `Versão: ${metadata.version}`,
    `Ambiente: ${metadata.platform} / ${metadata.architecture} / ${metadata.target}`,
    `Versão do sistema: ${metadata.systemVersion}`,
    ...(metadata.distribution
      ? [`Distribuição: ${metadata.distribution.name} ${metadata.distribution.version}`]
      : []),
    `Tags: ${metadata.tags.join(", ")}`,
    `Rodada: ${metadata.round}/${metadata.rounds}`,
    `Resultado: ${statuses[metadata.status]}`,
    `Início: ${metadata.startedAt}`,
    `Fim: ${metadata.finishedAt ?? "Em execução"}`,
    `Duração: ${metadata.durationMs ?? 0} ms`,
    `Código de saída: ${metadata.exitCode ?? "-"}; sinal: ${metadata.signal ?? "-"}`,
    "",
    `PASSOS APROVADOS (${passed.length})`,
    ...(passed.length ? passed : ["Nenhum passo aprovado foi informado pelo teste."]),
    "",
    `FALHAS INFORMADAS (${failed.length})`,
    ...(failed.length ? failed : [metadata.status === "passed" ? "Nenhuma falha."
      : metadata.status === "running" ? "Aguardando a conclusão do teste."
        : "O processo não concluiu com sucesso. Consulte os diagnósticos no log completo."]),
    "",
    "Os passos acima são os resultados explicitamente emitidos pelo teste; não incluem cada gesto de interface.",
    `Log completo (passos, stdout, stderr e diagnósticos): ${metadata.log}`,
    "",
  ].join("\n");
}

export async function runReportedTests(options, {
  directory = path.join(root, "tests-carteiro"),
  cwd = root,
  version = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")).version,
  stdout = process.stdout,
  stderr = process.stderr,
  signals = process,
  platform = process.platform,
  osReleaseText,
} = {}) {
  const identity = systemIdentity({ platform, osReleaseText });
  const systemVersionSegment = identity.distribution
    ? pathSegment(`${identity.distribution.name}-${identity.systemVersion}`)
    : pathSegment(identity.systemVersion);
  const destination = path.join(directory, pathSegment(version), identity.platform,
    systemVersionSegment,
    options.suite.replaceAll(":", "-"), pathSegment(options.target),
    pathSegment(options.scenario), pathSegment(JSON.stringify(options.tags)));
  mkdirSync(destination, { recursive: true });
  const lockPath = path.join(destination, ".running");
  let lock;
  try {
    lock = openSync(lockPath, "wx");
  } catch (cause) {
    if (["win32", "linux"].includes(platform) && cause.code === "EEXIST" && removeStaleLock(lockPath)) {
      try {
        lock = openSync(lockPath, "wx");
      } catch (retryCause) {
        throw new Error(`Cannot start test report at ${destination}. Another run may be active; check .running before retrying.`, { cause: retryCause });
      }
    } else {
      throw new Error(`Cannot start test report at ${destination}. Another run may be active; check .running before retrying.`, { cause });
    }
  }
  const results = [];
  try {
    writeSync(lock, `${process.pid}\n`);
    for (const name of readdirSync(destination)) {
      if (/^rodada-\d+\.(log|json|txt)$/.test(name)) unlinkSync(path.join(destination, name));
    }
    for (let round = 1; round <= options.runs; round++) {
      const basename = path.join(destination, `rodada-${String(round).padStart(3, "0")}`);
      const logPath = `${basename}.log`;
      const metadataPath = `${basename}.json`;
      const summaryPath = `${basename}.txt`;
      const metadata = {
        version, suite: options.suite, tags: options.tags, target: options.target,
        scenario: options.scenario, round, rounds: options.runs,
        platform: identity.platform, distribution: identity.distribution,
        systemVersion: identity.systemVersion,
        osRelease: os.release(), architecture: process.arch,
        node: process.version, hostname: os.hostname(), ci: Boolean(process.env.CI),
        command: [process.execPath, ...options.command], startedAt: new Date().toISOString(),
        status: "running", passedSteps: [], failures: [],
        log: path.basename(logPath), summary: path.basename(summaryPath),
      };
      const file = openSync(logPath, "w");
      let child;
      let interrupted;
      const listeners = new Map();
      const readers = [];
      const passed = [];
      const failed = [];
      const record = (stream, line) => {
        const text = stripVTControlCharacters(line);
        writeSync(file, `[${new Date().toISOString()}][${stream}] ${text}\n`);
        if (stream === "stdout" || stream === "stderr") {
          const success = /(?:\bPASS\b|^\s*✔|^\s*ok \d+\s+-)/u.test(text);
          const failure = /(?:NÃO PASSOU|\bFAIL(?:ED)?\b|^\s*✖|^\s*not ok \d+|(?:^|\s)\w*Error(?:\s*\[[^\]]+\])?:)/u.test(text);
          if (success) passed.push(text);
          if (failure) failed.push(text);
          if (success || failure) writeFileSync(summaryPath, readableSummary(metadata, passed, failed));
        }
      };
      try {
        writeFileSync(metadataPath, `${JSON.stringify(metadata, null, 2)}\n`);
        writeFileSync(summaryPath, readableSummary(metadata, passed, failed));
        record("report", JSON.stringify(metadata));
        stdout.write(`[report] ${options.suite} rodada ${round}/${options.runs}: ${logPath}\n`);
        child = spawn(process.execPath, options.command, {
          cwd, env: { ...process.env, CARTEIRO_TEST_ROUND: String(round), CARTEIRO_TEST_ROUNDS: String(options.runs) },
          stdio: ["inherit", "pipe", "pipe"],
        });
        for (const [name, stream, terminal] of [
          ["stdout", child.stdout, stdout], ["stderr", child.stderr, stderr],
        ]) {
          stream.on("data", chunk => terminal.write(chunk));
          const reader = createInterface({ input: stream, crlfDelay: Infinity });
          reader.on("line", line => record(name, line));
          readers.push(reader);
        }
        for (const signal of ["SIGINT", "SIGTERM"]) {
          const listener = () => { interrupted = signal; child.kill(signal); };
          signals.on(signal, listener);
          listeners.set(signal, listener);
        }
        const outcome = await new Promise(resolve => {
          child.once("error", error => resolve({ code: 1, signal: null, error }));
          child.once("close", (code, signal) => resolve({ code, signal }));
        });
        metadata.exitCode = outcome.code;
        metadata.signal = interrupted ?? outcome.signal;
        metadata.status = metadata.signal ? "interrupted" : outcome.code === 0 ? "passed" : "failed";
        if (outcome.error) {
          metadata.error = outcome.error.stack ?? String(outcome.error);
          record("stderr", metadata.error);
          stderr.write(`${metadata.error}\n`);
        }
        results.push(metadata);
      } finally {
        for (const [signal, listener] of listeners) signals.off(signal, listener);
        for (const reader of readers) reader.close();
        metadata.finishedAt = new Date().toISOString();
        metadata.durationMs = Date.parse(metadata.finishedAt) - Date.parse(metadata.startedAt);
        if (metadata.status === "running") metadata.status = "failed";
        try {
          metadata.passedSteps = passed;
          metadata.failures = failed;
          record("result", JSON.stringify(metadata));
          writeFileSync(metadataPath, `${JSON.stringify(metadata, null, 2)}\n`);
          writeFileSync(summaryPath, readableSummary(metadata, passed, failed));
        } finally {
          closeSync(file);
        }
      }
      stdout.write(`[report] rodada ${round}/${options.runs}: ${metadata.status} (${metadata.durationMs} ms)\n`);
      stdout.write(`[report] Resumo: ${summaryPath}\n[report] Log completo: ${logPath}\n`);
      if (interrupted) break;
    }
  } finally {
    closeSync(lock);
    unlinkSync(lockPath);
  }
  if (options.suite === "test:private:reports") {
    const message = await updateTestDashboard({ workspace: cwd, reportsDirectory: directory });
    stdout.write(`[report] ${message}\n`);
  }
  return results;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = reportOptions(process.argv.slice(2));
    const results = await runReportedTests(options);
    const interrupted = results.find(result => result.signal);
    process.exitCode = interrupted ? (interrupted.signal === "SIGINT" ? 130 : 143)
      : results.find(result => result.status !== "passed")?.exitCode ?? 0;
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
