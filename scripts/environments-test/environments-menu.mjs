import { createWeb, createDesktop } from "../about-test/about.test.mjs";
import { countOptions, environmentOptions } from "./options.mjs";
import { createEnvironmentAdapter, exerciseEnvironments } from "./scenario.mjs";

let target = "both";
const values = {};
for (const argument of process.argv.slice(2)) {
  const match = /^--([^=]+)=(.+)$/.exec(argument);
  if (!match) throw new Error(`Invalid environment option: ${argument}`);
  const [, key, value] = match;
  if (key === "target") {
    if (!["web", "desktop", "both"].includes(value)) throw new Error(`Invalid target: ${value}`);
    target = value;
  } else if (Object.hasOwn(countOptions, key) && /^\d+$/.test(value)) values[key] = Number(value);
  else throw new Error(`Unknown or invalid environment option: ${argument}`);
}
const options = environmentOptions(values);
for (const current of target === "both" ? ["web", "desktop"] : [target]) {
  const runtime = await (current === "web" ? createWeb() : createDesktop({ isolated: true }));
  try {
    await exerciseEnvironments(createEnvironmentAdapter(runtime), options, text => console.log(`[${current}][environments] ${text}`));
  } finally {
    await runtime.dispose();
  }
}
