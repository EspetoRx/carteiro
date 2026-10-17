import { createWeb, createDesktop } from "./about.test.mjs";
import { createDownloadablesAdapter, downloadablesAction } from "./documentation-test/downloadables-adapter.mjs";
import { exerciseDownloadables } from "./documentation-test/downloadables.mjs";

const options = { target: "both", action: "both" };
for (const arg of process.argv.slice(2)) {
  const match = /^--(target|action)=(.+)$/.exec(arg);
  if (!match) throw new Error(`Unknown option: ${arg}. Use --target=both|web|desktop and --action=both|download|open|random.`);
  const [, key, value] = match;
  if (key === "target") {
    if (!["both", "web", "desktop"].includes(value)) throw new Error(`Invalid target: ${value}`);
    options.target = value;
  } else options.action = downloadablesAction(value);
}
for (const target of options.target === "both" ? ["web", "desktop"] : [options.target]) {
  const runtime = await (target === "web" ? createWeb() : createDesktop({ isolated: true }));
  try {
    await exerciseDownloadables(createDownloadablesAdapter(runtime), {
      action: options.action, all: true, log: text => console.log(`[${target}] ${text}`),
    });
  } finally {
    await runtime.dispose();
  }
}
