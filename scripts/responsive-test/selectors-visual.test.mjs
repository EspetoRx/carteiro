import { createDesktop, createWeb } from "../about-test/about.test.mjs";
import { exerciseResponsiveSelectors } from "./selectors-visual.mjs";

const args = process.argv.slice(2);
if (args.some(argument => !argument.startsWith("--target="))) {
  throw new Error("Unknown argument. Use --target=web|desktop|both.");
}
const target = args.find(argument => argument.startsWith("--target="))?.slice("--target=".length) ?? "both";
if (!["web", "desktop", "both"].includes(target)) {
  throw new Error(`Unknown target "${target}". Use --target=web|desktop|both.`);
}
if (args.filter(argument => argument.startsWith("--target=")).length > 1) {
  throw new Error("Specify --target only once.");
}

for (const currentTarget of target === "both" ? ["web", "desktop"] : [target]) {
  console.log(`\n[${currentTarget}] Starting responsive selectors and window-control visibility test`);
  const runtime = await (currentTarget === "web" ? createWeb() : createDesktop({ isolated: true }));
  try {
    await exerciseResponsiveSelectors(runtime, message => console.log(`[${currentTarget}] ${message}`));
    console.log(`[${currentTarget}] PASS responsive workspace/environment selectors`);
  } finally {
    await runtime.dispose();
  }
}
