import assert from "node:assert/strict";
import { randomInt, randomUUID } from "node:crypto";
import { access, mkdir, readFile, readdir, realpath } from "node:fs/promises";
import path from "node:path";
import { waitFor } from "../about-test/shared.mjs";
import { workspaceOptions, chooseWorkspaceRoute, bindings } from "./options.mjs";
import { createWorkspaceFixtures } from "./fixtures.mjs";
import { createDOMWorkspaceAdapter } from "./platforms/dom.mjs";
import { createMacWorkspaceAdapter } from "./platforms/macos.mjs";
import { workspaceLabels } from "./platforms/native.mjs";

export const createWorkspaceAdapter = runtime => runtime.appleScript
  ? createMacWorkspaceAdapter(runtime) : createDOMWorkspaceAdapter(runtime);

export async function exerciseWorkspaces(adapter, values = {}, log = console.log, draw = randomInt) {
  const options = workspaceOptions(values);
  const fixtures = await createWorkspaceFixtures();
  const suffix = randomUUID().slice(0, 8);
  const deletionMessages = await workspaceLabels("modal.deleteWorkspaceMessage");
  const state = () => adapter.snapshot();
  async function settled(check, message) {
    let observed;
    try {
      await waitFor(async () => {
        observed = await state();
        return check(observed);
      }, message);
    } catch (cause) {
      throw new Error(`${message}; last workspace state: ${JSON.stringify(observed)}`, { cause });
    }
    return observed;
  }
  async function action(id, workspace) {
    const supportsShortcut = !(adapter.desktop && (
      process.platform === "win32" ||
      (process.platform === "linux" && ["next-workspace", "previous-workspace"].includes(id))
    ));
    const route = bindings[id] ? chooseWorkspaceRoute(adapter.hasNativeMenu, draw, supportsShortcut)
      : adapter.hasNativeMenu ? ["header", "native"][draw(2)] : "header";
    const routeNote = !supportsShortcut
      ? process.platform === "win32"
        ? " (Windows WebDriver cannot reliably invoke native menu accelerators)"
        : " (GTK WebDriver cannot synthesize bracket shortcuts)"
      : "";
    log(`Workspace action ${id}: route=${route}${routeNote}${workspace ? `, name=${workspace.name}` : ""}`);
    await adapter.act(id, route, route === "native" ? workspace?.name : workspace?.id);
  }
  async function newModal() {
    await action("new-workspace");
    await adapter.modal("workspace-create-dialog");
  }
  async function menuAvailability() {
    const current = await state();
    const index = current.workspaces.findIndex(workspace => workspace.id === current.activeId);
    const expected = {
      "new-workspace": true, "import-workspace": true,
      "next-workspace": current.workspaces.length > 0 && index < current.workspaces.length - 1,
      "previous-workspace": index > 0,
      "export-workspace": index >= 0, "export-workspace-any": current.workspaces.length > 0,
      "delete-workspace": index >= 0 && current.workspaces.length > 1,
      "delete-workspace-any": current.workspaces.length > 1,
    };
    if (adapter.desktop) expected["clone-workspace-from-git"] = true;
    const states = await adapter.menuStates();
    for (const [id, enabled] of Object.entries(expected)) {
      assert.equal(states[id].exists, true, `Workspace option exists: ${id}`);
      assert.equal(states[id].disabled, !enabled, `Workspace availability: ${id}`);
    }
    assert.equal(states["clone-workspace-from-git"].exists, adapter.desktop, "Git is desktop-only");
    await adapter.dismiss("escape");
    if (adapter.hasNativeMenu) await adapter.native.checkMenu(expected);
  }
  async function exportWorkspace(workspace, current) {
    const id = current ? "export-workspace" : "export-workspace-any";
    if (current) await adapter.select(workspace.id);
    const before = await state();
    const beforeFiles = await readdir(fixtures.directory);
    await adapter.exportFile(() => action(id, current ? undefined : workspace), null);
    assert.deepEqual(await readdir(fixtures.directory), beforeFiles, "Cancelling export creates no file");
    assert.equal((await state()).activeId, before.activeId, "Export cancellation preserves selection");
    const output = fixtures.output(`export-${randomUUID()}`);
    await adapter.exportFile(() => action(id, current ? undefined : workspace), output);
    await waitFor(async () => {
      try { return (await readFile(output, "utf8")).length > 0; }
      catch (error) { if (error.code === "ENOENT") return false; throw error; }
    }, `exported workspace file ${path.basename(output)}`);
    const parsed = JSON.parse(await readFile(output, "utf8"));
    assert.equal(parsed.name, workspace.name);
    assert.ok(Array.isArray(parsed.requests) && Array.isArray(parsed.folders));
    if (workspace.environments) assert.deepEqual(parsed.environments, workspace.environments, "Export uses the chosen workspace's environments");
    assert.equal((await state()).activeId, before.activeId, "Export never changes active workspace");
  }
  async function deleteWorkspace(workspace, current) {
    const id = current ? "delete-workspace" : "delete-workspace-any";
    if (current) await adapter.select(workspace.id);
    const before = await state();
    for (const button of ["cancel", "close"]) {
      await action(id, current ? undefined : workspace);
      await adapter.modal("workspace-delete-dialog");
      const text = await adapter.modalText("workspace-delete-dialog");
      assert.ok(deletionMessages.some(message => text.includes(message.replace("{name}", workspace.name))),
        `Delete confirmation identifies the workspace and warns that deletion is irreversible: ${text}`);
      await adapter.modalButton("workspace-delete-dialog", button);
      await adapter.modal("workspace-delete-dialog", false);
      assert.equal((await state()).workspaces.length, before.workspaces.length);
    }
    await action(id, current ? undefined : workspace);
    await adapter.modal("workspace-delete-dialog");
    await adapter.modalButton("workspace-delete-dialog", "confirm");
    const after = await settled(next => next.workspaces.length === before.workspaces.length - 1, `workspace ${workspace.name} deleted`);
    assert.ok(!after.workspaces.some(item => item.id === workspace.id));
    assert.equal(after.activeId, before.activeId === workspace.id ? "" : before.activeId,
      "Deleting the active workspace selects No Workspace; other deletions preserve the selection");
  }
  try {
    const initial = await state();
    assert.equal(initial.workspaces.length, 1, "Workspace suite requires a fresh isolated runtime with one workspace");
    await menuAvailability();
    for (const method of ["outside", "escape"]) {
      await adapter.header();
      await adapter.dismiss(method);
      if (adapter.hasNativeMenu) await adapter.native.dismissMenu(method, () => adapter.dismiss("outside"));
    }
    await adapter.select("");
    assert.equal((await state()).activeId, "", "No Workspace is a genuine unselected state");
    await menuAvailability();
    if (adapter.refresh) {
      await adapter.refresh();
      assert.equal((await state()).activeId, "", "No Workspace survives reload");
    }
    await action("next-workspace");
    await settled(next => next.activeId === initial.workspaces[0].id, "Next from No Workspace selects first workspace");

    for (const close of ["cancel", "close"]) {
      await newModal();
      await adapter.fill("workspace-create-name", "Discarded workspace");
      await adapter.modalButton("workspace-create-dialog", close);
      await adapter.modal("workspace-create-dialog", false);
      assert.equal((await state()).workspaces.length, initial.workspaces.length);
    }
    await newModal();
    await adapter.fill("workspace-create-name", ` ${initial.workspaces[0].name.toUpperCase()} `);
    await waitFor(async () => {
      const error = await adapter.duplicateError();
      return !!error.text && error.disabled;
    }, "duplicate workspace name displays an error and disables Create");
    const error = await adapter.duplicateError();
    if (error.color) {
      const [red, green, blue] = error.color.match(/\d+/g).map(Number);
      assert.ok(red > green && red > blue, `Duplicate-name error is red: ${error.color}`);
    }
    await adapter.modalButton("workspace-create-dialog", "cancel");

    for (let index = 0; index < options["create-how-many-workspaces"]; index++) {
      const name = [index === 0 ? "Default" : `Workspace ${suffix}-${index}`,
        `Workspace with a long readable name ${suffix}-${index}`, `Área de trabalho 日本語 ${suffix}-${index}`][index % 3];
      await newModal();
      await adapter.fill("workspace-create-name", name);
      await adapter.click("workspace-create-confirm");
      await adapter.modal("workspace-create-dialog", false);
      await settled(next => next.workspaces.some(workspace => workspace.name === name && workspace.id === next.activeId), `new workspace ${name} is active`);
      assert.equal((await state()).label, name, "The selector displays the workspace's actual name");
      log(`PASS create workspace ${name}`);
    }
    if (adapter.desktop) await exerciseGitClone(adapter, fixtures, action, settled, suffix, log);

    const beforeCancellation = await state();
    await adapter.importFile(() => action("import-workspace"), null);
    assert.deepEqual(await state(), beforeCancellation, "Cancelling import preserves workspaces and selection");
    const beforeImports = beforeCancellation.workspaces.length;
    for (let index = 0; index < options["import-how-many-workspaces"]; index++) {
      const name = `Imported-${suffix}-${index}`;
      await adapter.importFile(() => action("import-workspace"), await fixtures.importFile(name));
      await settled(next => next.workspaces.some(workspace => workspace.name === name && workspace.id === next.activeId), `imported workspace ${name} is active`);
      await waitFor(async () => { await adapter.autoSavePrompt(); return true; }, "import autosave choice");
      log(`PASS import workspace ${name}`);
    }
    assert.equal((await state()).workspaces.length, beforeImports + options["import-how-many-workspaces"]);

    const readableWorkspaces = (await state()).workspaces;
    for (const [index, width] of [1280, 900, 640, 375, 320].entries()) {
      await adapter.select(readableWorkspaces[index % readableWorkspaces.length].id);
      await adapter.responsive(width, readableWorkspaces);
    }
    await adapter.responsive(1280);
    const all = (await state()).workspaces;
    for (let from = 0; from < Math.min(options["check-over-how-many-workspaces"], all.length - 1); from++) {
      await adapter.select(all[from].id);
      await menuAvailability();
      await action("next-workspace");
      await settled(next => next.activeId === all[from + 1].id, "Next selects the following workspace");
      await action("previous-workspace");
      await settled(next => next.activeId === all[from].id, "Previous selects the preceding workspace");
    }
    await adapter.select(all.at(-1).id);
    await menuAvailability();
    const exportable = [...all.filter(item => item.name.startsWith(`Imported-${suffix}-`)),
      ...all.filter(item => !item.name.startsWith(`Imported-${suffix}-`))];
    for (let index = 0; index < options["export-how-many-workspaces"]; index++) {
      await exportWorkspace(exportable[index % all.length], false);
    }
    for (let index = 0; index < options["export-how-many-actuals-workspaces"]; index++) {
      await exportWorkspace(all[index % all.length], true);
    }
    for (let index = 0; index < options["delete-how-many-workspaces"]; index++) {
      const current = await state();
      const workspace = index % 2 ? current.workspaces.find(item => item.id === current.activeId) ?? current.workspaces.at(-1)
        : current.workspaces.find(item => item.id !== current.activeId);
      await deleteWorkspace(workspace, false);
    }
    for (let index = 0; index < options["delete-how-many-actual-workspaces"]; index++) {
      await deleteWorkspace((await state()).workspaces.at(-1), true);
    }
    await menuAvailability();
    adapter.assertHealthy?.();
    log("PASS Workspace menu: availability, dismissal, CRUD, navigation, No Workspace and responsive widths");
  } finally {
    try { await fixtures.dispose(); }
    finally { await adapter.dispose?.(); }
  }
}

async function exerciseGitClone(adapter, fixtures, action, settled, suffix, log) {
  async function expectGitError(key) {
    const messages = await workspaceLabels(`gitClone.${key}`);
    await waitFor(async () => {
      const error = await adapter.read("git-clone-error");
      return error.exists && messages.includes(error.text) && (await adapter.read("git-clone-submit")).disabled;
    }, `Git validation displays ${key} and disables creation`);
  }
  const existingName = (await adapter.snapshot()).workspaces[0].name;
  for (const close of ["cancel", "close"]) {
    await action("clone-workspace-from-git");
    await adapter.modal("git-clone-modal");
    await adapter.modalButton("git-clone-modal", close);
    await adapter.modal("git-clone-modal", false);
  }
  await action("clone-workspace-from-git");
  await adapter.modal("git-clone-modal");
  await adapter.fill("git-clone-url", fixtures.repository);
  await adapter.fill("git-clone-parent", fixtures.directory);
  await adapter.fill("git-clone-folder", ` ${existingName.toUpperCase()} `);
  await expectGitError("duplicateWorkspaceName");
  for (const [folder, key] of [["../invalid", "invalidFolderName"], ["occupied", "targetExists"]]) {
    await adapter.fill("git-clone-folder", folder);
    await expectGitError(key);
  }
  await adapter.fill("git-clone-folder", `clone-${suffix}`);
  await adapter.fill("git-clone-parent", path.join(fixtures.directory, "missing-parent"));
  await expectGitError("parentNotReachable");
  await adapter.native.fileDialog(() => adapter.click("git-clone-choose-parent"), "directory", null);
  assert.equal((await adapter.read("git-clone-parent")).value, path.join(fixtures.directory, "missing-parent"),
    "Cancelling the parent picker preserves the entered path");
  await mkdir(fixtures.directory, { recursive: true });
  await adapter.native.fileDialog(() => adapter.click("git-clone-choose-parent"), "directory", fixtures.directory);
  assert.equal(await realpath((await adapter.read("git-clone-parent")).value), await realpath(fixtures.directory),
    "The directory picker sets the selected parent");
  await waitFor(async () => !(await adapter.read("git-clone-submit")).disabled, "Git clone destination validated");
  await adapter.click("git-clone-submit");
  await adapter.modal("git-clone-modal", false);
  await settled(next => next.workspaces.some(item => item.name === `clone-${suffix}` && item.id === next.activeId), "cloned workspace selected");
  await access(path.join(fixtures.directory, `clone-${suffix}`, ".git"));
  log("PASS Git clone: cancellation, validation, local repository cloned and workspace activated");
}
