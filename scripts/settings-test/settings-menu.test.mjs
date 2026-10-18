import { createWeb, createDesktop } from "../about-test/about.test.mjs";
import { createSettingsAdapter, exerciseSettings, selectSettingsActions, settingsActions, settingsActionsForTarget } from "./scenario.mjs";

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
    const available = settingsActionsForTarget(target);
    const actions = options.actions.filter(action => available.includes(action));
    const skipped = options.actions.filter(action => !available.includes(action));
    if (skipped.length) log(`SKIP native Windows/Linux file-picker actions: ${skipped.map(action => action.id).join(",")}; run them with --target=web.`);
    if (actions.length) {
      log(`Settings actions (${actions.length}): ${actions.map(action => action.id).join(",")}`);
      await exerciseSettings(createSettingsAdapter(runtime), actions, log);
    }
  } finally {
    await runtime.dispose();
  }
}
