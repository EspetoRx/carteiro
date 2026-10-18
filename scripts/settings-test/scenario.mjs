import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { shuffled } from "../regression-test/regression-plan.mjs";
import { createDOMSettingsAdapter } from "./dom.mjs";
import { createMacSettingsAdapter } from "./macos.mjs";
import { createCertificateFixtures } from "./fixtures.mjs";
import { generalActions } from "./general.mjs";
import { proxyActions, certificateActions } from "./profiles.mjs";
import { presentationActions } from "./presentation.mjs";
import { shortcutActions } from "./shortcuts.mjs";
import { section, sections } from "./shared.mjs";

export const settingsActions = [...generalActions, ...proxyActions, ...certificateActions, ...presentationActions, ...shortcutActions];

export function selectSettingsActions(value = "random", draw = randomInt, catalogue = settingsActions) {
  if (value === "all") return [...catalogue];
  if (value === "random" || /^[1-9]\d*$/.test(value)) {
    const count = value === "random" ? draw(1, catalogue.length + 1) : Number(value);
    if (!Number.isSafeInteger(count) || count < 1 || count > catalogue.length) {
      throw new Error(`--settings-actions must be between 1 and ${catalogue.length}, all, random, or a comma-separated list of action IDs.`);
    }
    return shuffled(catalogue, draw).slice(0, count);
  }
  const ids = value.split(",");
  if (new Set(ids).size !== ids.length) throw new Error("Settings action IDs must be unique.");
  return ids.map(id => {
    const found = catalogue.find(action => action.id === id);
    if (!found) throw new Error(`Unknown settings action: ${id}`);
    return found;
  });
}

export function settingsActionsForTarget(target, platform = process.platform, catalogue = settingsActions) {
  if (target !== "desktop" || !["win32", "linux"].includes(platform)) return [...catalogue];
  const nativePickerActions = new Set(["certificates-ca", "certificates-client-pair", "certificates-cancel-picker"]);
  return catalogue.filter(action => !nativePickerActions.has(action.id));
}

export const createSettingsAdapter = runtime => runtime.appleScript
  ? createMacSettingsAdapter(runtime)
  : createDOMSettingsAdapter(runtime);

export async function exerciseSettingsNavigation(adapter, log = console.log) {
  for (const method of adapter.methods) {
    await adapter.open(method);
    for (const name of sections) await section(adapter, name);
    log(`PASS settings: ${method} opening and all six sections`);
  }
}

export async function exerciseSettings(adapter, actions, log = console.log, fixtureFactory = createCertificateFixtures) {
  assert.ok(actions.length, "At least one settings action is required.");
  let fixtures;
  try {
    await exerciseSettingsNavigation(adapter, log);
    if (actions.some(action => ["certificates-ca", "certificates-client-pair"].includes(action.id))) fixtures = await fixtureFactory();
    for (const action of actions) {
      log(`START settings action: ${action.id}`);
      // Remount the section so unsaved validation forms cannot leak into the next action.
      await section(adapter, action.section === "general" ? "language" : "general");
      await section(adapter, action.section);
      await action.run(adapter, fixtures);
      adapter.assertHealthy?.();
      log(`PASS settings action: ${action.id}`);
    }
    // Leave a neutral view for subsequent randomly ordered regression scenarios.
    await section(adapter, "general");
  } finally {
    try { await fixtures?.dispose(); }
    finally { adapter.dispose?.(); }
  }
}
