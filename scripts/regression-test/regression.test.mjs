import { randomInt } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createWeb, createDesktop } from "../about-test/about.test.mjs";
import { choosePaths, exerciseAbout, run } from "../about-test/shared.mjs";
import { createDOMAdapter } from "../documentation-test/dom.mjs";
import { createMacDocumentationAdapter } from "../documentation-test/macos.mjs";
import { exerciseDocumentation } from "../documentation-test/scenario.mjs";
import { exerciseSearch, selectSearchWords, searchWords } from "../documentation-test/search.mjs";
import { runRegressionSuite } from "./regression-plan.mjs";
import { exerciseDownloadables } from "../documentation-test/downloadables.mjs";
import { createDownloadablesAdapter, downloadablesAction, downloadablesActionForTarget } from "../documentation-test/downloadables-adapter.mjs";
import { createSettingsAdapter, exerciseSettings, selectSettingsActions, settingsActionsForTarget } from "../settings-test/scenario.mjs";
import { exerciseWindowControls } from "../window-control-test/scenario.mjs";
import { exerciseCollectionVisualTests } from "./collections-visual.mjs";
import { exerciseDesktopCollectionTests } from "./collections-desktop.mjs";
import { exerciseCollectionDragDrop } from "./collections-drag-drop.mjs";
import { exerciseResponsiveSelectors } from "../responsive-test/selectors-visual.mjs";
import { exerciseTabBarRegression } from "./tab-bar.mjs";
import { exerciseRequestsMenu } from "./requests-menu.mjs";
import { exerciseWindowsRequestFileDialogs } from "./platforms/windows/request-file-dialogs.mjs";
import { exerciseLinuxRequestFileDialogs } from "./platforms/linux/request-file-dialogs.mjs";
import { countOptions, workspaceOptions } from "../workspaces-test/options.mjs";
import { createWorkspaceAdapter, exerciseWorkspaces } from "../workspaces-test/scenario.mjs";
import { countOptions as environmentCountOptions, environmentOptions } from "../environments-test/options.mjs";
import { createEnvironmentAdapter, exerciseEnvironments } from "../environments-test/scenario.mjs";
import { countOptions as flowCountOptions, flowOptions } from "../flows-test/options.mjs";
import { exerciseFlows } from "../flows-test/scenario.mjs";
import { assertLinuxDialogTools } from "../workspaces-test/platforms/native.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const options = { target: "both", runs: 1, action: "random", scenario: null };
const workspaceCounts = {};
const environmentCounts = {};
const flowCounts = {};
const requestedScenario = process.argv.slice(2)
  .find(arg => arg.startsWith("--scenario="))?.slice("--scenario=".length)
  .split(",").map(name => name.trim()) ?? [];
for (const arg of process.argv.slice(2)) {
  const count = /^--([^=]+)=(\d+)$/.exec(arg);
  if (count && Object.hasOwn(environmentCountOptions, count[1])) {
    environmentCounts[count[1]] = Number(count[2]);
    continue;
  }
  if (count && Object.hasOwn(flowCountOptions, count[1]) &&
      (count[1] !== "delete-how-many-flows" || requestedScenario.includes("flows"))) {
    flowCounts[count[1]] = Number(count[2]);
    continue;
  }
  if (count && Object.hasOwn(countOptions, count[1])) {
    workspaceCounts[count[1]] = Number(count[2]);
    continue;
  }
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
    options.scenarioNames = value.split(",").map(name => name.trim());
  } else if (key === "downloadables-action") options.action = downloadablesAction(value);
  else options.words = selectSearchWords(value);
}
const workspacePlan = workspaceOptions(workspaceCounts);
const environmentPlan = environmentOptions(environmentCounts);
const flowPlan = flowOptions(flowCounts);
if (Object.keys(flowCounts).length && !requestedScenario.includes("flows")) {
  throw new Error("Flow count options require --scenario=flows.");
}

// Register additional independent UI scenarios here. Execution remains sequential.
const scenarios = {
  environments: Object.assign(async (runtime, log) => {
    if (!runtime.page && !runtime.appleScript && process.platform === "win32") {
      log("Windows regression: environment import/export is exercised with native system file dialogs.");
    }
    await exerciseEnvironments(createEnvironmentAdapter(runtime), environmentPlan, log);
  }, { freshRuntime: true }),
  workspaces: Object.assign(async (runtime, log) => {
    if (!runtime.page && !runtime.appleScript && process.platform === "win32") {
      log("Windows regression: workspace import/export is exercised with native system file dialogs.");
    }
    await exerciseWorkspaces(createWorkspaceAdapter(runtime), workspacePlan, log);
  }, { freshRuntime: true }),
  async collectionsDesktop(runtime, log) {
    if (runtime.page) {
      log("SKIP desktop-only collections workflow on the web target");
      return false;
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
      await run(process.execPath, ["--test", "scripts/app-test/platforms/web/tab-bar.test.mjs"], { cwd: root });
      log("PASS full web TabBar regression test");
      return;
    }
    await exerciseTabBarRegression(runtime, log);
  },
  async requestsMenu(runtime, log) {
    await exerciseRequestsMenu(runtime, log);
    if (!runtime.page && !runtime.appleScript && process.platform === "win32") {
      await exerciseWindowsRequestFileDialogs(runtime, log);
    }
    if (!runtime.page && !runtime.appleScript && process.platform === "linux") {
      await exerciseLinuxRequestFileDialogs(runtime, log);
    }
  },
  flows: Object.assign(async (runtime, log) => {
    if (!runtime.page && process.platform === "linux") {
      await assertLinuxDialogTools();
    }
    await exerciseFlows(runtime, flowPlan, log);
  }, { freshRuntime: true }),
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
    if (downloadAction !== options.action) log("Windows desktop skips native save dialogs and uses Open copy; save-dialog coverage is available on Linux, macOS and the web.");
    const checkDownloads = () => exerciseDownloadables(downloads, { action: downloadAction, log });
    await exerciseDocumentation(adapter, topics, log, checkDownloads);
    await exerciseSearch(adapter, words, log, checkDownloads);
    await checkDownloads();
  },
};

for (const name of options.scenarioNames ?? []) {
  if (!scenarios[name]) throw new Error(`Unknown regression scenario: ${name}`);
}

const failures = await runRegressionSuite({
  roundOffset: Number(process.env.CARTEIRO_TEST_ROUND ?? 1) - 1,
  totalRuns: Number(process.env.CARTEIRO_TEST_ROUNDS ?? options.runs),
  targets: options.target === "both" ? ["web", "desktop"] : [options.target],
  runs: options.runs,
  scenarios: options.scenario
    ? Object.fromEntries(options.scenarioNames.map(name => [name, scenarios[name]]))
    : scenarios,
  createRuntime: target => target === "web" ? createWeb() : createDesktop({ isolated: true }),
  finalScenarios: options.scenario ? {} : {
    collectionsVisual: exerciseCollectionVisualTests,
    async quit(runtime, log) {
      if (runtime.page) return false;
      const method = ["click", "shortcut"][randomInt(2)];
      log(`Quit Carteiro: method=${method}, platform=${process.platform}`);
      await runtime.quit(method);
      await runtime.assertQuit();
      log(`PASS Quit Carteiro via ${method}`);
    },
  },
  desktopScenarios: options.scenario ? {} : {
    windowControls: (runtime, log) => exerciseWindowControls(
      runtime,
      process.platform === "darwin" ? "macos" : process.platform === "win32" ? "windows" : "linux",
      log,
    ),
  },
});

if (failures.length) process.exitCode = 1;
