import assert from "node:assert/strict";
import { randomInt, randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { waitFor } from "../about-test/shared.mjs";
import { workspaceLabels as localizedLabels } from "../workspaces-test/platforms/native.mjs";
import { environmentOptions, bindings, chooseEnvironmentRoute, supportsEnvironmentShortcut } from "./options.mjs";
import { createEnvironmentFixtures, fixtureVariables } from "./fixtures.mjs";
import { createDOMEnvironmentAdapter } from "./platforms/dom.mjs";
import { createMacEnvironmentAdapter } from "./platforms/macos.mjs";

export const createEnvironmentAdapter = runtime => runtime.appleScript
  ? createMacEnvironmentAdapter(runtime) : createDOMEnvironmentAdapter(runtime);

export async function exerciseEnvironments(adapter, values = {}, log = console.log, draw = randomInt) {
  const options = environmentOptions(values);
  const fixtures = await createEnvironmentFixtures();
  const suffix = randomUUID().slice(0, 8);
  const expectedVariables = new Map();
  const state = () => adapter.snapshot();
  const dialog = kind => `environment-${kind}-dialog`;
  async function settled(check, description) {
    let observed;
    try {
      await waitFor(async () => {
        observed = await state();
        return check(observed);
      }, description);
    } catch (cause) {
      throw new Error(`${description}; last environment state: ${JSON.stringify(observed)}`, { cause });
    }
    return observed;
  }
  async function action(id, environment) {
    const canUseShortcut = supportsEnvironmentShortcut(id, {
      desktop: adapter.desktop, platform: process.platform,
    });
    const route = bindings[id] ? chooseEnvironmentRoute(adapter.hasNativeMenu, draw, canUseShortcut)
      : adapter.hasNativeMenu ? ["header", "native"][draw(2)] : "header";
    const routeNote = !canUseShortcut
      ? process.platform === "linux" && id.endsWith("-environment")
        ? " (Linux WebDriver cannot reliably synthesize bracket-key navigation shortcuts)"
        : " (Windows WebDriver cannot reliably invoke native menu accelerators)"
      : "";
    log(`Environment action ${id}: route=${route}${routeNote}${environment ? `, name=${environment.name}` : ""}`);
    await adapter.act(id, route, environment);
  }
  async function availability() {
    const current = await state();
    const index = current.environments.findIndex(environment => environment.id === current.activeId);
    const expected = {
      "new-environment": true, "add-variable": current.environments.length > 0,
      "next-environment": current.environments.length > 0 && index < current.environments.length - 1,
      "previous-environment": index > 0, "import-environment": true,
      "export-active-environment": index >= 0, "export-environment-any": current.environments.length > 0,
      "delete-active-environment": index >= 0, "delete-environment-any": current.environments.length > 0,
    };
    const actual = await adapter.menuStates();
    for (const [id, enabled] of Object.entries(expected)) {
      assert.equal(actual[id].exists, true, `Environment action exists: ${id}`);
      assert.equal(actual[id].disabled, !enabled, `Environment availability: ${id}`);
    }
    await adapter.dismiss("escape");
    if (adapter.hasNativeMenu && process.platform !== "win32") await adapter.native.checkMenu(expected);
  }
  async function expectError(id, key) {
    const labels = await localizedLabels(key);
    await waitFor(async () => {
      const error = await adapter.error(id);
      return error.exists && labels.includes(error.text) && (await adapter.read("environment-confirm")).disabled;
    }, `${key} is shown and confirmation is disabled`);
    const error = await adapter.error(id);
    if (error.color) {
      const [red, green, blue] = error.color.match(/\d+/g).map(Number);
      assert.ok(red > green && red > blue, `Validation error must be red: ${error.color}`);
    }
  }
  async function importFile(name) {
    await adapter.importFile(() => action("import-environment"), await fixtures.importFile(name));
    if (adapter.desktop) {
      await adapter.modal("file-autosave-dialog");
      await adapter.modalButton("file-autosave-dialog", "cancel");
      await adapter.modal("file-autosave-dialog", false);
    }
  }
  async function assertVariables(expected) {
    let actual;
    try {
      await waitFor(async () => {
        actual = await adapter.variables();
        return JSON.stringify(actual.map(({ key, value }) => ({ key, value }))) ===
          JSON.stringify(expected.map(({ key, value }) => ({ key, value })));
      }, `environment contains exactly the expected variables: ${JSON.stringify(expected)}`);
    } catch (cause) {
      throw new Error(`Environment variables differ: expected ${JSON.stringify(expected)}; observed ${JSON.stringify(actual)}`, { cause });
    }
  }
  async function variableScenario(environment) {
    await adapter.select(environment.id);
    const before = await adapter.variables();
    for (const button of ["cancel", "close"]) {
      await action("add-variable");
      await adapter.modal(dialog("add-variable"));
      assert.equal((await adapter.read("environment-target")).value, environment.name, "Active environment is preselected");
      await adapter.fill("environment-variable-key", "discarded");
      await adapter.fill("environment-variable-value", "not-created");
      await adapter.modalButton(dialog("add-variable"), button);
      await adapter.modal(dialog("add-variable"), false);
      await assertVariables(before);
    }
    const key = `fixture_${suffix}`;
    const value = `value-${suffix}-42`;
    const environments = (await state()).environments;
    const targetIndex = environments.findIndex(item => item.id === environment.id);
    await action("add-variable");
    await adapter.modal(dialog("add-variable"));
    await adapter.fill("environment-variable-key", key);
    await adapter.fill("environment-variable-value", value);
    if (targetIndex > 0) {
      await adapter.chooseTarget(0);
      await expectError("environment-variable-error", "modal.variableDuplicate");
      await adapter.chooseTarget(targetIndex);
      assert.equal((await adapter.read("environment-target")).value, environment.name);
      assert.equal((await adapter.read("environment-confirm")).disabled, false,
        "A key used in another environment is allowed in this environment");
    }
    await adapter.click("environment-confirm");
    await adapter.modal(dialog("add-variable"), false);
    const after = [...before, { key, value }];
    await assertVariables(after);
    expectedVariables.set(environment.id, after);
    await action("add-variable");
    await adapter.modal(dialog("add-variable"));
    await adapter.fill("environment-variable-key", ` ${key} `);
    await adapter.fill("environment-variable-value", "must-not-overwrite");
    await expectError("environment-variable-error", "modal.variableDuplicate");
    const all = (await adapter.read("environment-target")).value;
    assert.equal(all, environment.name);
    await adapter.modalButton(dialog("add-variable"), "cancel");
    await assertVariables(after);
    log(`PASS variable creation, value, duplicate protection and cancellation: ${environment.name}`);
  }
  async function exportEnvironment(environment, current) {
    if (current) await adapter.select(environment.id);
    const before = await state();
    const id = current ? "export-active-environment" : "export-environment-any";
    const files = await readdir(fixtures.directory);
    await adapter.exportFile(() => action(id, current ? undefined : environment), null);
    assert.deepEqual(await readdir(fixtures.directory), files, "Cancelled export creates no file");
    assert.equal((await state()).activeId, before.activeId);
    const output = fixtures.output();
    await adapter.exportFile(() => action(id, current ? undefined : environment), output);
    await waitFor(async () => {
      try { return (await readFile(output, "utf8")).length > 0; }
      catch (error) { if (error.code === "ENOENT") return false; throw error; }
    }, "exported .cenv file");
    const data = JSON.parse(await readFile(output, "utf8"));
    assert.equal(data.name, environment.name);
    assert.ok(Array.isArray(data.variables));
    assert.deepEqual(data.variables.map(({ key, value }) => ({ key, value })),
      (expectedVariables.get(environment.id) ?? []).map(({ key, value }) => ({ key, value })));
    if (environment.name.startsWith("Imported-") || environment.name.startsWith("Renamed-")) {
      assert.deepEqual(data.variables, fixtureVariables, "Imported variable flags and values survive export");
    }
    assert.equal((await state()).activeId, before.activeId, "Export preserves selection");
  }
  async function deleteEnvironment(environment, current) {
    if (current) await adapter.select(environment.id);
    const before = await state();
    const id = current ? "delete-active-environment" : "delete-environment-any";
    const messages = await localizedLabels("modal.deleteEnvironmentMessage");
    for (const button of ["cancel", "close", "confirm"]) {
      await action(id, current ? undefined : environment);
      await adapter.modal(dialog("delete"));
      const text = await adapter.modalText(dialog("delete"));
      assert.ok(messages.some(message => text.includes(message.replace("{name}", environment.name))),
        `Deletion names its target and warns that it is irreversible: ${text}`);
      await adapter.modalButton(dialog("delete"), button);
      await adapter.modal(dialog("delete"), false);
      if (button !== "confirm") assert.deepEqual(await state(), before, "Cancelling deletion preserves environment state");
    }
    const after = await settled(next => next.environments.length === before.environments.length - 1, "environment deleted");
    assert.ok(!after.environments.some(item => item.id === environment.id));
    assert.equal(after.activeId, before.activeId === environment.id ? "" : before.activeId,
      "Deleting active selects No Environment; deleting another preserves selection");
    if (!after.activeId) await assertVariables([]);
  }
  try {
    const initial = await state();
    assert.equal(initial.environments.length, 1, "Environment suite requires a fresh isolated runtime with one environment");
    expectedVariables.set(initial.environments[0].id, await adapter.variables());
    await availability();
    for (const method of ["outside", "escape"]) {
      await adapter.header();
      await adapter.dismiss(method);
      if (adapter.hasNativeMenu && process.platform !== "win32") {
        await adapter.native.dismissMenu(method, () => adapter.dismiss("outside"));
      }
    }
    await adapter.select("");
    assert.equal((await state()).activeId, "", "No Environment is a real empty selection");
    await assertVariables([]);
    await availability();
    if (adapter.refresh) {
      await adapter.refresh();
      assert.equal((await state()).activeId, "", "No Environment survives reload");
    }
    if (supportsEnvironmentShortcut("previous-environment", {
      desktop: adapter.desktop, platform: process.platform,
    })) {
      await adapter.act("previous-environment", "shortcut");
      assert.equal((await state()).activeId, "", "Previous from No Environment does not wrap");
    }
    await action("next-environment");
    await settled(next => next.activeId === initial.environments[0].id, "Next from No Environment selects the first environment");
    await variableScenario(initial.environments[0]);
    for (const button of ["cancel", "close"]) {
      await action("new-environment");
      await adapter.modal(dialog("create"));
      await adapter.fill("environment-name", "Discarded environment");
      await adapter.modalButton(dialog("create"), button);
      await adapter.modal(dialog("create"), false);
      assert.equal((await state()).environments.length, 1);
    }
    await action("new-environment");
    await adapter.modal(dialog("create"));
    await adapter.fill("environment-name", ` ${initial.environments[0].name.toUpperCase()} `);
    await expectError("environment-name-error", "modal.envDuplicate");
    await adapter.modalButton(dialog("create"), "cancel");
    for (let index = 0; index < options["create-how-many-environments"]; index++) {
      const name = [index === 0 ? "Default" : `Environment-${suffix}-${index}`,
        `Environment with a long readable name ${suffix}-${index}`, `Ambiente 日本語 ${suffix}-${index}`][index % 3];
      await action("new-environment");
      await adapter.modal(dialog("create"));
      await adapter.fill("environment-name", name);
      await adapter.click("environment-confirm");
      await adapter.modal(dialog("create"), false);
      const current = await settled(next => next.environments.some(item => item.name === name && item.id === next.activeId),
        `created environment ${name} is active`);
      assert.equal(current.label, name);
      expectedVariables.set(current.activeId, []);
      if (index === 0) await variableScenario(current.environments.find(item => item.id === current.activeId));
      log(`PASS create environment ${name}`);
    }
    const beforeImport = await state();
    await adapter.importFile(() => action("import-environment"), null);
    assert.deepEqual(await state(), beforeImport, "Import cancellation leaves memory unchanged");
    for (const button of ["cancel", "close"]) {
      await importFile(initial.environments[0].name);
      await adapter.modal(dialog("import-rename"));
      await expectError("environment-name-error", "modal.envDuplicate");
      await adapter.modalButton(dialog("import-rename"), button);
      await adapter.modal(dialog("import-rename"), false);
      assert.deepEqual(await state(), beforeImport, "Cancelling an import name conflict creates nothing");
    }
    for (let index = 0; index < options["import-how-many-environments"]; index++) {
      const duplicate = index % 2 === 1;
      const name = `${duplicate ? "Renamed" : "Imported"}-${suffix}-${index}`;
      await importFile(duplicate ? initial.environments[0].name : name);
      if (duplicate) {
        await adapter.modal(dialog("import-rename"));
        await expectError("environment-name-error", "modal.envDuplicate");
        await adapter.fill("environment-name", name);
        await adapter.click("environment-confirm");
        await adapter.modal(dialog("import-rename"), false);
      }
      const current = await settled(next => next.environments.some(item => item.name === name && item.id === next.activeId),
        `imported environment ${name} is active`);
      expectedVariables.set(current.activeId, fixtureVariables);
      await assertVariables(fixtureVariables);
      assert.equal(current.environments.length, beforeImport.environments.length + index + 1);
      log(`PASS ${duplicate ? "conflicting" : "regular"} environment import ${name}`);
    }
    const all = (await state()).environments;
    for (const [index, width] of [1280, 900, 640, 375, 320].entries()) {
      await adapter.select(all[index % all.length].id);
      await adapter.responsive(width, all);
    }
    await adapter.responsive(1280, all);
    for (let index = 0; index < Math.min(options["check-over-how-many-environments"], all.length - 1); index++) {
      await adapter.select(all[index].id);
      await availability();
      await action("next-environment");
      await settled(next => next.activeId === all[index + 1].id, "Next selects the following environment");
      await action("previous-environment");
      await settled(next => next.activeId === all[index].id, "Previous selects the preceding environment");
    }
    await adapter.select(all[0].id);
    if (supportsEnvironmentShortcut("previous-environment", {
      desktop: adapter.desktop, platform: process.platform,
    })) {
      await adapter.act("previous-environment", "shortcut");
      assert.equal((await state()).activeId, all[0].id, "Previous does not wrap at the beginning");
    }
    await adapter.select(all.at(-1).id);
    await availability();
    if (supportsEnvironmentShortcut("next-environment", {
      desktop: adapter.desktop, platform: process.platform,
    })) {
      await adapter.act("next-environment", "shortcut");
      assert.equal((await state()).activeId, all.at(-1).id, "Next does not wrap at the end");
    }
    const exportable = [...all.filter(item => item.name.startsWith("Imported-")), ...all.filter(item => !item.name.startsWith("Imported-"))];
    for (let index = 0; index < options["export-how-many-environments"]; index++) {
      await exportEnvironment(exportable[index % all.length], false);
    }
    for (let index = 0; index < options["export-how-many-actuals-environments"]; index++) {
      await exportEnvironment(all[index % all.length], true);
    }
    for (let index = 0; index < options["delete-how-many-environments"]; index++) {
      const current = await state();
      const target = index % 2 ? current.environments.find(item => item.id === current.activeId) ?? current.environments.at(-1)
        : current.environments.find(item => item.id !== current.activeId);
      await deleteEnvironment(target, false);
    }
    for (let index = 0; index < options["delete-how-many-actual-environments"]; index++) {
      await deleteEnvironment((await state()).environments.at(-1), true);
    }
    await availability();
    adapter.assertHealthy?.();
    log("PASS Environment menu: routes, variables, CRUD, conflict import, No Environment, boundaries and responsive widths");
  } finally {
    try { await fixtures.dispose(); }
    finally { await adapter.dispose?.(); }
  }
}
