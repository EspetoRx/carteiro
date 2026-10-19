import { randomInt } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createWeb, createDesktop } from "../about-test/about.test.mjs";
import { choosePaths, exerciseAbout, run } from "../about-test/shared.mjs";
import { createDOMAdapter } from "../documentation-test/dom.mjs";
import { createMacDocumentationAdapter } from "../documentation-test/macos.mjs";
import { exerciseDocumentation } from "../documentation-test/scenario.mjs";
import { exerciseSearch, selectSearchWords, searchWords } from "../documentation-test/search.mjs";
import { runRegression, shuffled } from "./regression-plan.mjs";
import { exerciseDownloadables } from "../documentation-test/downloadables.mjs";
import { createDownloadablesAdapter, downloadablesAction, downloadablesActionForTarget } from "../documentation-test/downloadables-adapter.mjs";
import { createSettingsAdapter, exerciseSettings, selectSettingsActions, settingsActionsForTarget } from "../settings-test/scenario.mjs";
import { exerciseWindowControls } from "../window-control-test/scenario.mjs";
import { exerciseCollectionVisualTests } from "./collections-visual.mjs";
import { exerciseDesktopCollectionTests } from "./collections-desktop.mjs";
import { exerciseCollectionDragDrop } from "./collections-drag-drop.mjs";
import { exerciseResponsiveSelectors } from "../responsive-test/selectors-visual.mjs";
import { exerciseTabBarRegression } from "./tab-bar.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const options = { target: "both", runs: 1, action: "random", scenario: null };
for (const arg of process.argv.slice(2)) {
  const match = /^--(target|runs|scenario|search-for-words|downloadables-action|settings-actions)=(.+)$/.exec(arg);
  if (!match) throw new Error(`Unknown option: ${arg}`);
  const [, key, value] = match;
  if (key === "target") {
    if (!["both", "web", "desktop"].includes(value)) throw new Error(`Invalid target: ${value}`);
    options.target = value;
  } else if (key === "runs") {
    if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) throw new Error("--runs must be a positive safe integer.");
    options.runs = Number(value);
  } else if (key === "settings-actions") {
    selectSettingsActions(value);
    options.settingsActions = value;
  } else if (key === "scenario") {
    options.scenario = value;
  } else if (key === "downloadables-action") options.action = downloadablesAction(value);
  else options.words = selectSearchWords(value);
}

// Register additional independent UI scenarios here. Execution remains sequential.
const scenarios = {
  async collectionsDesktop(runtime, log) {
    if (runtime.page) {
      log("SKIP desktop-only collections workflow on the web target");
      return;
    }
    await exerciseDesktopCollectionTests(runtime, log);
  },
  async collectionsDragDrop(runtime, log) {
    await exerciseCollectionDragDrop(runtime, log);
  },
  async responsiveSelectors(runtime, log) {
    await exerciseResponsiveSelectors(runtime, log);
  },
  async tabBar(runtime, log) {
    if (runtime.page) {
      log("START full web TabBar regression test");
      await run(process.execPath, ["--test", "scripts/app-test/tab-bar.test.mjs"], { cwd: root });
      log("PASS full web TabBar regression test");
      return;
    }
    await exerciseTabBarRegression(runtime, log);
  },
  async settings(runtime, log) {
    const available = settingsActionsForTarget(runtime.page ? "web" : "desktop");
    const actions = selectSettingsActions(options.settingsActions, randomInt, available);
    log(`Settings actions (${actions.length}): ${actions.map(action => action.id).join(",")}`);
    await exerciseSettings(createSettingsAdapter(runtime), actions, log);
  },
  async about(runtime, log) {
    const runs = randomInt(1, 6);
    const windowsDesktop = !runtime.page && !runtime.appleScript && process.platform === "win32";
    if (windowsDesktop) log("SKIP About shortcut: Windows WebDriver cannot trigger the native F2 accelerator; using the App Header menu.");
    for (let i = 0; i < runs; i++) {
      const paths = choosePaths(windowsDesktop ? { open: "menu" } : {});
      log(`About ${i + 1}/${runs}: ${JSON.stringify(paths)}`);
      await exerciseAbout(runtime, paths);
    }
    await exerciseAbout(runtime, { open: "menu", close: "close" });
  },
  async documentation(runtime, log) {
    const adapter = runtime.appleScript ? createMacDocumentationAdapter(runtime) : createDOMAdapter(runtime);
    const topics = randomInt(1, 9);
    const words = options.words ?? selectSearchWords(String(randomInt(1, searchWords.length + 1)));
    log(`Documentation: topics=${topics}, words=${JSON.stringify(words)}`);
    const downloads = createDownloadablesAdapter(runtime);
    const downloadAction = downloadablesActionForTarget(options.action, runtime.page ? "web" : "desktop");
    if (downloadAction !== options.action) log("Windows/Linux desktop skips native save dialogs and uses Open copy; save-dialog coverage is available on macOS and the web.");
    const checkDownloads = () => exerciseDownloadables(downloads, { action: downloadAction, log });
    await exerciseDocumentation(adapter, topics, log, checkDownloads);
    await exerciseSearch(adapter, words, log, checkDownloads);
    await checkDownloads();
  },
};

if (options.scenario && !scenarios[options.scenario]) {
  throw new Error(`Unknown regression scenario: ${options.scenario}`);
}

for (let round = 1; round <= options.runs; round++) {
  for (const target of shuffled(options.target === "both" ? ["web", "desktop"] : [options.target])) {
    const log = text => console.log(`[round ${round}/${options.runs}][${target}] ${text}`);
    const runtime = await (target === "web" ? createWeb() : createDesktop({ isolated: true }));
    try {
      const selectedScenarios = options.scenario
        ? { [options.scenario]: scenarios[options.scenario] }
        : scenarios;
      await runRegression(runtime, selectedScenarios, log);
      if (!options.scenario) {
        log("START collections visual tests (final regression scenario)");
        if (await exerciseCollectionVisualTests(runtime, log)) {
          log("PASS collections visual tests (final regression scenario)");
        }
      }
      if (target === "desktop" && !options.scenario) {
        const method = ["click", "shortcut"][randomInt(2)];
        log(`Quit Carteiro: method=${method}, platform=${process.platform}`);
        await runtime.quit(method);
        await runtime.assertQuit();
        log(`PASS Quit Carteiro via ${method}`);
      }
    } finally {
      await runtime.dispose();
    }
    if (target === "desktop" && !options.scenario) {
      const windowRuntime = await createDesktop({ isolated: true });
      try {
        await exerciseWindowControls(windowRuntime, process.platform === "darwin" ? "macos" : process.platform === "win32" ? "windows" : "linux", log);
      } finally {
        await windowRuntime.dispose();
      }
    }
  }
}
