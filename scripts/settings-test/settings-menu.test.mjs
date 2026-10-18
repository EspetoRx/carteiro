import { createWeb, createDesktop } from "./about.test.mjs";
import { createSettingsAdapter, exerciseSettings, selectSettingsActions, settingsActions } from "./settings-test/scenario.mjs";

const options = { target: "both", actions: settingsActions };
for (const arg of process.argv.slice(2)) {
  const match = /^--(target|settings-actions)=(.+)$/.exec(arg);
  if (!match) throw new Error(`Unknown option: ${arg}. Use --target=web|desktop|both, --settings-actions=all|random|N|id,id.`);
  const [, key, value] = match;
  if (key === "target") {
    if (!["web", "desktop", "both"].includes(value)) throw new Error(`Invalid target: ${value}`);
    options.target = value;
  } else options.actions = selectSettingsActions(value);
}

for (const target of options.target === "both" ? ["web", "desktop"] : [options.target]) {
  const runtime = await (target === "web" ? createWeb() : createDesktop({ isolated: true }));
  try {
    const log = text => console.log(`[${target}] ${text}`);
    log(`Settings actions (${options.actions.length}): ${options.actions.map(action => action.id).join(",")}`);
    await exerciseSettings(createSettingsAdapter(runtime), options.actions, log);
  } finally {
    await runtime.dispose();
  }
}
