import { createWeb, createDesktop } from "../about-test/about.test.mjs";
import { assertLinuxDialogTools } from "../workspaces-test/platforms/native.mjs";
import { countOptions, flowOptions } from "./options.mjs";
import { exerciseFlows } from "./scenario.mjs";

const options = { target: "both" };
const counts = {};
for (const argument of process.argv.slice(2)) {
  const match = /^--([^=]+)=(.+)$/.exec(argument);
  if (!match) {
    throw new Error("Use --target=web|desktop|both and --create-how-many-flows=N, --import-how-many-flows=N, --check-over-how-many-flows=N, --export-how-many-flows=N, --delete-how-many-flows=N.");
  }
  const [, key, value] = match;
  if (key === "target") {
    if (!["web", "desktop", "both"].includes(value)) {
      throw new Error(`Invalid --target: ${value}`);
    }
    options.target = value;
  } else if (Object.hasOwn(countOptions, key) && /^\d+$/.test(value)) {
    counts[key] = Number(value);
  } else {
    throw new Error(`Unknown or invalid Flow test option: ${argument}`);
  }
}

const plan = flowOptions(counts);
if (process.platform === "linux" && options.target !== "web") {
  await assertLinuxDialogTools();
}

for (const target of options.target === "both" ? ["web", "desktop"] : [options.target]) {
  console.log(`\n[${target}] Starting Flows menu test on ${process.platform}`);
  const runtime = await (target === "web" ? createWeb() : createDesktop({ isolated: true }));
  try {
    await exerciseFlows(runtime, plan, text => console.log(`[${target}] ${text}`));
  } finally {
    await runtime.dispose();
  }
}
