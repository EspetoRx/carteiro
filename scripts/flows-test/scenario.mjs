import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { waitFor } from "../about-test/shared.mjs";
import { shuffled } from "../regression-test/regression-plan.mjs";
import { flowOptions } from "./options.mjs";
import { createFlowFixtures } from "./fixtures.mjs";
import { createFlowAdapter } from "./platforms/adapter.mjs";
import { workspaceLabels } from "../workspaces-test/platforms/native.mjs";

const menuActions = ["new-flow", "import-flow", "export-flow", "delete-flow"];

function includesLocalizedLabel(actual, labels, label, description) {
  const expected = labels.map(value => value.trim().toLocaleLowerCase());
  assert.ok(expected.some(value => actual.toLocaleLowerCase().includes(value)),
    `${description} label is visible: ${actual}`);
  if (label === "export-flow" || label === "delete-flow") {
    assert.ok(expected.some(value => value.endsWith("...")),
      `${description} label indicates a submenu or confirmation with an ellipsis.`);
  }
}

export async function exerciseFlows(runtime, values = {}, log = console.log, draw = randomInt) {
  const options = flowOptions(values);
  const fixtures = await createFlowFixtures();
  const adapter = createFlowAdapter(runtime);
  const imports = [];
  const generated = [];
  const exported = [];
  const logStep = message => log(`[flows] ${message}`);

  async function assertMenu(flowCount) {
    const states = await adapter.menuStates();
    for (const action of menuActions) {
      assert.equal(states[action].exists, true, `Flow menu option exists: ${action}`);
    }
    assert.equal(states["new-flow"].disabled, false, "New Flow is always enabled");
    assert.equal(states["import-flow"].disabled, false, "Import Flow is always enabled");
    assert.equal(states["export-flow"].disabled, flowCount === 0,
      "Export Flow is disabled only when no Flows exist");
    assert.equal(states["delete-flow"].disabled, flowCount === 0,
      "Delete Flow is disabled only when no Flows exist");
    for (const action of menuActions) {
      includesLocalizedLabel(states[action].text, await workspaceLabels(`flow.${action.replace("-flow", "")}`),
        action, action);
    }
    await adapter.dismiss("escape");
    await adapter.dismiss("outside");
    if (adapter.hasNativeMenu) {
      await adapter.native.checkMenu({
        "new-flow": true,
        "import-flow": true,
        "export-flow": flowCount > 0,
        "delete-flow": flowCount > 0,
      });
    }
  }

  async function responsiveHeaderChecks() {
    const restore = runtime.page ? runtime.page.viewportSize() : await runtime.windowRect();
    try {
      for (const width of [320, 440, 720, 1300]) {
        await adapter.setWidth(width);
        await adapter.openHeader();
        const snapshot = await adapter.responsiveSnapshot();
        assert.ok(snapshot.width >= 320, `AppHeader width is supported: ${snapshot.width}`);
        if (runtime.page) {
          assert.ok(snapshot.menu, `Flows dropdown is visible at viewport width ${width}`);
          assert.ok(snapshot.menu.left >= 0 && snapshot.menu.right <= snapshot.width,
            `Flows dropdown remains in the viewport at ${width}px: ${JSON.stringify(snapshot.menu)}`);
          assert.ok(snapshot.menu.scrollWidth <= snapshot.menu.clientWidth + 1,
            `Flows dropdown has no horizontal overflow at ${width}px`);
        }
        await adapter.closeHeader();
        logStep(`Flows menu responsive layout: ${width}px`);
      }
    } finally {
      if (runtime.page) await runtime.page.setViewportSize(restore);
      else await runtime.setWindowRect(restore);
    }
  }

  async function openAndCloseNewFlow(index) {
    const route = await adapter.selectRoute("new-flow");
    logStep(`New Flow ${index + 1}/${options["create-how-many-flows"]}: route=${route}`);
    const beforeIds = new Set((await adapter.state()).flows.map(flow => flow.id));
    await adapter.act("new-flow", route);
    await waitFor(async () => (await adapter.state()).flows.some(flow => !beforeIds.has(flow.id)),
      `New Flow ${index + 1} to appear`);
    const flow = (await adapter.state()).flows.find(item => !beforeIds.has(item.id));
    assert.ok(flow);
    generated.push(flow);
    await adapter.assertEditorOpen(flow.id);
    await adapter.closeFlowTab(flow.id);
    await adapter.waitForNoFlowTab(flow.id);
    return flow;
  }

  async function invokeImport(route, file, text, dismissMethod) {
    if (runtime.page) {
      await adapter.createFileDialogMock(file, text, fixtures.output(0));
      if (dismissMethod) await adapter.cancelNextImport();
      await adapter.act("import-flow", route);
      await waitFor(async () => (await adapter.dialogRecords()).some(record => record.command === "open"),
        "Flow Open picker invocation");
      return;
    }
    await adapter.native.fileDialog(() => adapter.act("import-flow", route), "open",
      dismissMethod ? null : file,
      dismissMethod ? { dismissMethod } : {});
  }

  async function importFlow(index, route) {
    const fixture = await fixtures.importFile(index);
    for (const dismissMethod of ["close", "cancel"]) {
      const before = (await adapter.state()).flows.length;
      await invokeImport(route, fixture.file, JSON.stringify(fixture.flow), dismissMethod);
      if (runtime.page) await adapter.allowNextImport();
      await waitFor(async () => (await adapter.state()).flows.length === before,
        `Flow import ${dismissMethod} leaves the list unchanged`);
      logStep(`Import Flow dialog dismissed by ${dismissMethod}`);
    }

    const before = (await adapter.state()).flows.map(item => item.id);
    await invokeImport(route, fixture.file, JSON.stringify(fixture.flow));
    if (runtime.page) {
      const records = await adapter.dialogRecords();
      const open = records.find(record => record.command === "open");
      assert.ok(open, "Web test invoked the Open picker");
      const encoded = JSON.stringify(open.args);
      assert.ok(encoded.includes("cflw") && encoded.includes("cflow"),
        `Flow Open picker restricts selection to .cflw/.cflow files: ${encoded}`);
    }
    await adapter.dismissAutoSavePrompt();
    await waitFor(async () => (await adapter.state()).flows.some(item => !before.includes(item.id)),
      `Imported Flow ${index} to appear`);
    const flow = (await adapter.state()).flows.find(item => !before.includes(item.id));
    assert.ok(flow);
    assert.equal(flow.name, `${fixture.flow.name} (Imported)`);
    imports.push(flow);
    await adapter.assertEditorOpen(flow.id);
    await adapter.importedFlowListed(flow.name);
    logStep(`Imported Flow ${flow.name} is open in a tab and visible in the left Flows panel`);
    return flow;
  }

  async function exportFlow(flow, index, route) {
    const output = fixtures.output(index);
    if (runtime.page) {
      await adapter.createFileDialogMock("", "", output);
      await adapter.cancelNextExport();
      await adapter.act("export-flow", route, flow.name);
      await waitFor(async () => (await adapter.dialogRecords()).some(record => record.command === "save"),
        "Flow Save picker cancellation");
      assert.equal(await adapter.exportedWebFile(), null,
        "Canceling the Save picker does not create an exported Flow");
      await adapter.allowNextExport();
      await adapter.createFileDialogMock("", "", output);
      await adapter.act("export-flow", route, flow.name);
      await waitFor(async () => Boolean(await adapter.exportedWebFile()), "Flow export write");
      const records = await adapter.dialogRecords();
      const save = records.find(record => record.command === "save");
      const write = records.find(record => record.command === "write");
      assert.ok(save && JSON.stringify(save.args).includes("cflw"),
        "Save picker requests the .cflw extension");
      assert.ok(write && JSON.stringify(write.args).includes(flow.name),
        "Export writes the selected Flow content");
    } else {
      await adapter.native.fileDialog(() => adapter.act("export-flow", route, flow.name),
        "save", null, { dismissMethod: "cancel" });
      await adapter.native.fileDialog(() => adapter.act("export-flow", route, flow.name), "save", output);
      assert.ok((await stat(output)).isFile(), `Export created ${output}`);
      const parsed = JSON.parse(await readFile(output, "utf8"));
      assert.equal(parsed.name, flow.name, "Export contains the selected Flow");
    }
    exported.push(flow.id);
    logStep(`Exported ${flow.name}; cancellation created no output and Save created the Flow file`);
  }

  async function deleteFlow(flow, route) {
    const deleteLabel = await adapter.menuItemName(flow.id, "delete-flow");
    assert.ok(deleteLabel.includes(flow.name), "Delete submenu lists the selected Flow.");
    for (const button of ["cancel", "close"]) {
      await adapter.act("delete-flow", route, flow.name);
      await adapter.modal(true);
      const text = await adapter.modalText();
      const warnings = await workspaceLabels("modal.deleteFlowMessage");
      assert.ok(text.includes(flow.name),
        `Delete confirmation identifies the Flow "${flow.name}": ${JSON.stringify(text)}`);
      assert.ok(warnings.some(message => text.includes(message.replace("{name}", flow.name))),
        `Delete confirmation states that the operation is irreversible: ${text}`);
      await adapter.modalButton(button);
      await adapter.modal(false);
      await adapter.waitForFlow(flow.name);
      logStep(`Delete Flow confirmation dismissed using ${button}; Flow remains`);
    }
    await adapter.act("delete-flow", route, flow.name);
    await adapter.modal(true);
    await adapter.modalButton("confirm");
    await adapter.modal(false);
    await adapter.waitForFlow(flow.name, false);
    await adapter.waitForNoFlowTab(flow.id);
    logStep(`Deleted ${flow.name} and verified its tab is closed`);
  }

  try {
    await adapter.showFlowPanel();
    await responsiveHeaderChecks();
    await adapter.showFlowPanel();
    await assertMenu(0);

    const firstCreated = options["create-how-many-flows"] > 0
      ? await openAndCloseNewFlow(0)
      : null;
    if (firstCreated) await assertMenu(1);
    for (let index = firstCreated ? 1 : 0; index < options["create-how-many-flows"]; index++) {
      await openAndCloseNewFlow(index);
    }

    for (let index = 0; index < options["import-how-many-flows"]; index++) {
      const route = await adapter.selectRoute("import-flow");
      logStep(`Import Flow ${index + 1}/${options["import-how-many-flows"]}: route=${route}`);
      const imported = await importFlow(index + 1, route);
      if (!firstCreated && index === 0) await assertMenu(1);
      else await assertMenu((await adapter.state()).flows.length);
      if (index === 0) generated.push(imported);
    }
    if (!generated.length) await assertMenu(0);

    const flows = (await adapter.state()).flows;
    assert.ok(flows.length >= options["check-over-how-many-flows"]);
    const checkedFlows = shuffled(flows, draw).slice(0, options["check-over-how-many-flows"]);
    for (const flow of checkedFlows) {
      for (const kind of ["export-flow", "delete-flow"]) {
        const label = await adapter.menuItemName(flow.id, kind);
        assert.ok(label.includes(flow.name), `${kind} submenu includes ${flow.name}`);
        await adapter.dismiss("escape");
      }
    }
    logStep(`Checked export/delete menu entries for ${checkedFlows.length} Flow(s)`);

    const exportFlows = shuffled(flows, draw).slice(0, options["export-how-many-flows"]);
    for (const [index, flow] of exportFlows.entries()) {
      const route = await adapter.selectRoute("export-flow");
      await exportFlow(flow, index + 1, route);
    }

    const deletions = shuffled(flows, draw).slice(0, options["delete-how-many-flows"]);
    for (const flow of deletions) {
      const route = await adapter.selectRoute("delete-flow");
      await deleteFlow(flow, route);
    }
    adapter.assertHealthy();
    logStep(`PASS: created=${options["create-how-many-flows"]}, imported=${imports.length}, checked=${checkedFlows.length}, exported=${exported.length}, deleted=${deletions.length}`);
  } finally {
    try {
      await adapter.assertHealthy();
    } finally {
      await fixtures.dispose();
    }
  }
}
