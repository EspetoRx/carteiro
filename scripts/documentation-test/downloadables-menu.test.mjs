import { createWeb, createDesktop } from "../about-test/about.test.mjs";
import { createDownloadablesAdapter, downloadablesAction, downloadablesActionForTarget } from "./downloadables-adapter.mjs";
import { exerciseDownloadables } from "./downloadables.mjs";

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
    const action = downloadablesActionForTarget(options.action, target);
    if (action !== options.action) console.log("[desktop] Windows desktop skips native save dialogs and uses Open copy; save-dialog coverage is available on Linux, macOS and the web.");
    await exerciseDownloadables(createDownloadablesAdapter(runtime), {
      action, all: true, log: text => console.log(`[${target}] ${text}`),
    });
  } finally {
    await runtime.dispose();
  }
}
