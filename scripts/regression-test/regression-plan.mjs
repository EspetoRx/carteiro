import { randomInt } from "node:crypto";

export function shuffled(items, draw = randomInt) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = draw(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

const red = text => `\u001b[31m${text}\u001b[0m`;

export async function runRegression(
  createRuntime,
  scenarios,
  log,
  draw = randomInt,
  finalScenarios = {},
  freshRuntimePerScenario = false,
) {
  const failures = [];
  let runtime;
  let lastScenario;

  function fail(name, phase, error) {
    failures.push({ name, phase, error });
    const details = error?.stack ?? String(error);
    const stderr = error?.stderr?.trim();
    log(red(`NÃO PASSOU ${name} (${phase})\n${details}${stderr ? `\n${stderr}` : ""}`));
  }

  async function dispose(name) {
    const current = runtime;
    runtime = undefined;
    if (!current) return;
    try {
      await current.dispose();
    } catch (error) {
      fail(name, "cleanup", error);
    }
  }

  const entries = [...shuffled(Object.entries(scenarios), draw), ...Object.entries(finalScenarios)];
  for (const [name, exercise] of entries) {
    lastScenario = name;
    log(`START ${name}`);
    let phase = "setup";
    try {
      if (exercise.freshRuntime) await dispose(name);
      runtime ??= await createRuntime();
      phase = "scenario";
      const result = await exercise(runtime, log);
      if (result !== false) log(`PASS ${name}`);
      if (freshRuntimePerScenario || exercise.freshRuntime) await dispose(name);
    } catch (error) {
      fail(name, phase, error);
      await dispose(name);
    }
  }
  await dispose(lastScenario);
  return failures;
}

export function reportRegressionSummary(failures, log = console.log) {
  log("\nResumo da regressão");
  if (!failures.length) {
    log("Nenhum teste falhou.");
    return;
  }
  log(red(`NÃO PASSOU: ${failures.length} falha(s).`));
  for (const { round, target, platform, name, phase, error } of failures) {
    log(red(`[round ${round}][${target}][${platform}] ${name} (${phase}): ${error?.message ?? String(error)}`));
  }
}

export async function runRegressionSuite({
  targets,
  runs,
  scenarios,
  finalScenarios = {},
  desktopScenarios = {},
  createRuntime,
  platform = process.platform,
  log = console.log,
  draw = randomInt,
  roundOffset = 0,
  totalRuns = runs,
}) {
  const failures = [];
  for (let localRound = 1; localRound <= runs; localRound++) {
    const round = localRound + roundOffset;
    for (const target of shuffled(targets, draw)) {
      const targetLog = text => log(`[round ${round}/${totalRuns}][${target}] ${text}`);
      const factory = () => createRuntime(target);
      const results = await runRegression(
        factory,
        scenarios,
        targetLog,
        draw,
        finalScenarios,
        target === "desktop" && platform === "darwin",
      );
      if (target === "desktop") {
        results.push(...await runRegression(factory, desktopScenarios, targetLog, draw));
      }
      failures.push(...results.map(failure => ({ ...failure, round, target, platform })));
    }
  }
  reportRegressionSummary(failures, log);
  return failures;
}
