import assert from "node:assert/strict";
import { test } from "node:test";
import { exerciseSettings, exerciseSettingsNavigation, selectSettingsActions, settingsActions, settingsActionsForTarget } from "./scenario.mjs";
import { sections } from "./shared.mjs";
import { runRegression } from "../regression-test/regression-plan.mjs";
import { createMacSettingsAdapter } from "./macos.mjs";
import { presentationActions } from "./presentation.mjs";

test("language action waits for persistence when the detected locale is already selected", async () => {
  let selectedSection = "language";
  let pending = false;
  let locale = null;
  let readsWhilePending = 0;
  let clicks = 0;
  const adapter = {
    async click(id) {
      if (id.startsWith("settings-tab-")) {
        selectedSection = id.slice("settings-tab-".length);
      } else {
        assert.equal(id, "settings-language-pt-BR");
        pending = true;
        locale = null;
        clicks++;
      }
    },
    async read(id) {
      return {
        exists: id === `settings-panel-${selectedSection}`,
        pressed: id === `settings-tab-${selectedSection}` || id === "settings-language-pt-BR",
        text: "Atalhos de teclado",
      };
    },
    async storage() {
      if (pending) {
        readsWhilePending++;
        pending = false;
        return { locale, lang: "pt-BR" };
      }
      locale = "pt-BR";
      return { locale, lang: "pt-BR" };
    },
  };
  await presentationActions.find(action => action.id === "language-pt-BR").run(adapter);
  assert.equal(clicks, 2, "The action selects and restores the original language");
  assert.equal(readsWhilePending, 2, "Selection and restoration both wait for persistence");
  assert.equal(locale, "pt-BR");
});

function fakeAdapter() {
  let active = "general";
  const calls = [];
  return {
    calls,
    methods: ["header", "native"],
    open: async method => { calls.push(`open:${method}`); },
    click: async id => { active = id.replace("settings-tab-", ""); calls.push(`click:${id}`); },
    read: async id => ({
      exists: id === `settings-panel-${active}`,
      pressed: id === `settings-tab-${active}`,
    }),
  };
}

test("settings random selection is bounded, without duplicates, replayable and does not mutate the catalogue", () => {
  const original = settingsActions.map(action => action.id);
  assert.equal(new Set(original).size, original.length);
  assert.deepEqual(new Set(settingsActions.map(action => action.section)), new Set(sections));
  assert.equal(selectSettingsActions("random", (min, max) => max ? min : 0).length, 1);
  assert.equal(selectSettingsActions("random", (min, max) => max ? max - 1 : min - 1).length, original.length);
  const selected = selectSettingsActions("7", () => 0);
  assert.equal(new Set(selected.map(action => action.id)).size, 7);
  assert.deepEqual(selectSettingsActions(selected.map(action => action.id).join(",")), selected);
  assert.deepEqual(selectSettingsActions("all").map(action => action.id), original);
  assert.deepEqual(settingsActions.map(action => action.id), original);
  for (const value of ["0", "-1", "1.5", "unknown", "general-ssl,general-ssl", String(original.length + 1), ""]) {
    assert.throws(() => selectSettingsActions(value));
  }
});

test("only Windows desktop filters native certificate picker actions; Linux retains them", () => {
  for (const platform of ["win32"]) {
    const actions = settingsActionsForTarget("desktop", platform);
    assert.ok(!actions.some(action => ["certificates-ca", "certificates-client-pair", "certificates-cancel-picker"].includes(action.id)));
    assert.equal(settingsActionsForTarget("web", platform).length, settingsActions.length);
  }
  assert.equal(settingsActionsForTarget("desktop", "darwin").length, settingsActions.length);
  assert.equal(settingsActionsForTarget("desktop", "linux").length, settingsActions.length);
});

test("macOS settings detects selected controls from their accessibility class", async () => {
  const adapter = createMacSettingsAdapter({
    appleScript: async () => ["Theme", "0", "false", "true", "theme-card, selected"].join("\u001f"),
  });
  assert.equal((await adapter.read("settings-theme-system")).pressed, true);
});

test("settings navigation exercises header/native routes and every section", async () => {
  const a = fakeAdapter();
  await exerciseSettingsNavigation(a, () => {});
  assert.deepEqual(a.calls.filter(call => call.startsWith("open:")), ["open:header", "open:native"]);
  for (const name of sections) assert.equal(a.calls.filter(call => call === `click:settings-tab-${name}`).length, 2);
});

test("settings actions run once with their own section and clean certificate fixtures even on failure", async () => {
  const a = fakeAdapter();
  let disposed = false;
  let executed = false;
  const fixtures = { ca: "public.pem", dispose: async () => { disposed = true; } };
  const actions = [{
    id: "certificates-ca", section: "certificates",
    run: async (_, files) => { executed = true; assert.equal(files, fixtures); throw new Error("fixture failure"); },
  }];
  const log = [];
  await assert.rejects(exerciseSettings(a, actions, text => log.push(text), async () => fixtures), /fixture failure/);
  assert.equal(executed, true);
  assert.equal(disposed, true);
  assert.ok(!log.some(text => text === "PASS settings action: certificates-ca"));
});

test("a broken settings tab cannot be reported as passing navigation", async () => {
  const a = fakeAdapter();
  a.read = async id => ({ exists: true, pressed: id !== "settings-tab-proxy" });
  await assert.rejects(exerciseSettingsNavigation(a, () => {}), /proxy is the selected tab/);
});

test("regression includes settings once in randomized order alongside the other menus", async () => {
  const calls = [];
  await runRegression(async () => ({ async dispose() {} }), Object.fromEntries(["about", "documentation", "settings"].map(name => [
    name, async () => { calls.push(name); },
  ])), () => {}, () => 0);
  assert.deepEqual(new Set(calls), new Set(["about", "documentation", "settings"]));
  assert.equal(calls.length, 3);
  assert.notEqual(calls[0], "about");
});
