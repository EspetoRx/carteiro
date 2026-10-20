import { createWeb, createDesktop } from "../about-test/about.test.mjs";
import { countOptions, workspaceOptions } from "./options.mjs";
import { createWorkspaceAdapter, exerciseWorkspaces } from "./scenario.mjs";
import { assertLinuxDialogTools } from "./platforms/native.mjs";

let target = "both";
const values = {};
for (const argument of process.argv.slice(2)) {
  const match = /^--([^=]+)=(.+)$/.exec(argument);
  if (!match) throw new Error(`Invalid workspace option: ${argument}`);
  const [, key, value] = match;
  if (key === "target") {
    if (!["web", "desktop", "both"].includes(value)) throw new Error(`Invalid target: ${value}`);
    target = value;
  } else if (Object.hasOwn(countOptions, key) && /^\d+$/.test(value)) values[key] = Number(value);
  else throw new Error(`Unknown or invalid workspace option: ${argument}`);
}
const options = workspaceOptions(values);
if (process.platform === "linux" && target !== "web") await assertLinuxDialogTools();
for (const current of target === "both" ? ["web", "desktop"] : [target]) {
  const desktopEnvironment = process.platform === "linux"
    ? { ...process.env, GDK_BACKEND: "x11", GTK_USE_PORTAL: "0" }
    : process.env;
  const runtime = await (current === "web" ? createWeb() : createDesktop({ isolated: true, env: desktopEnvironment }));
  try {
    await exerciseWorkspaces(createWorkspaceAdapter(runtime), options, text => console.log(`[${current}][workspaces] ${text}`));
  } finally {
    await runtime.dispose();
  }
}
