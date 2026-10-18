import { randomInt } from "node:crypto";

export function shuffled(items, draw = randomInt) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = draw(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export async function runRegression(runtime, scenarios, log, draw = randomInt) {
  for (const [name, exercise] of shuffled(Object.entries(scenarios), draw)) {
    log(`START ${name}`);
    await exercise(runtime, log);
    log(`PASS ${name}`);
  }
}
