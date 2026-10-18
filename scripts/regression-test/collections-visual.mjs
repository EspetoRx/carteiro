import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { findDownloadFile } from "../documentation-test/downloadables.mjs";
import { createDownloadablesAdapter } from "../documentation-test/downloadables-adapter.mjs";
import { waitFor } from "../about-test/shared.mjs";

const workspaceFile = "left-sidebar-collections-requests-visual-tests.cwsk";

export async function exerciseCollectionVisualTests(runtime, log) {
  if (!runtime.page) {
    log("SKIP collection visual tests: the native macOS adapter does not expose DOM interaction.");
    return;
  }

  const { page } = runtime;
  const applicationErrors = [];
  const onPageError = error => applicationErrors.push(error.message);
  page.on("pageerror", onPageError);
  await page.setViewportSize({ width: 1280, height: 1100 });

  const folderHeader = name => page.locator(".folder-header").filter({
    has: page.locator(".folder-name").getByText(name, { exact: true }),
  });
  const requestRow = name => page.locator(".request-item").filter({
    has: page.locator(".req-name").getByText(name, { exact: true }),
  });
  const contextMenu = page.locator(".collection-context-menu");

  async function clickMenuItem(name) {
    await contextMenu.getByRole("button", { name, exact: true }).click();
  }

  async function clickRequestOrderTarget(name) {
    await contextMenu.locator(".context-menu-submenu .context-menu-item")
      .filter({ hasText: name })
      .last()
      .click();
  }

  async function expandFolder(name) {
    const header = folderHeader(name);
    const content = header.locator("xpath=..").locator(":scope > .folder-content");
    if (!(await content.isVisible())) await header.click();
    await content.waitFor({ state: "visible" });
  }

  async function openRequestContextMenu(name) {
    const row = requestRow(name);
    await row.evaluate(element => element.scrollIntoView({ block: "center", inline: "nearest" }));
    await row.click({ button: "right" });
    await contextMenu.waitFor({ state: "visible" });
  }

  async function openFolderContextMenu(name) {
    const header = folderHeader(name);
    await header.evaluate(element => element.scrollIntoView({ block: "center", inline: "nearest" }));
    await header.click({ button: "right" });
    await contextMenu.waitFor({ state: "visible" });
  }

  async function createFolder(name, parentName) {
    if (parentName) {
      await expandFolder(parentName);
      const parent = folderHeader(parentName);
      await parent.getByRole("button", { name: "New Subfolder" }).click();
    } else {
      await page.locator(".workspace-actions-bar .action-btn").nth(0).click();
    }
    const dialog = page.locator(".create-folder-dialog");
    await dialog.waitFor({ state: "visible" });
    await dialog.locator("input").fill(name);
    await dialog.locator(".save-choice-primary").click();
    await folderHeader(name).waitFor({ state: "visible" });
  }

  async function createRequest(name, { parentName, protocol = "http" } = {}) {
    if (parentName) {
      await expandFolder(parentName);
      const parent = folderHeader(parentName);
      await parent.getByRole("button", { name: "New Request" }).click();
    } else {
      await page.locator(".workspace-actions-bar .action-btn").nth(1).click();
    }
    const dialog = page.locator(".create-request-dialog");
    await dialog.waitFor({ state: "visible" });
    await dialog.locator("input").fill(name);
    await dialog.locator("select.protocol-select").selectOption(protocol);
    await dialog.locator(".save-choice-primary").click();
    await requestRow(name).waitFor({ state: "visible" });
  }

  async function confirmDelete() {
    const dialog = page.locator(".save-choice-modal:visible").last();
    await dialog.waitFor({ state: "visible" });
    await dialog.locator(".base-modal-confirm-danger").click();
  }

  async function locationOf(name) {
    return requestRow(name).evaluate(row => {
      const list = row.closest(".folder-draggable-list, .draggable-list");
      return list?.getAttribute("data-parent-id") || null;
    });
  }

  async function orderOf(element) {
    return element.evaluate(item => {
      const wrapper = item.closest(".tree-item-wrapper");
      const siblings = [...wrapper.parentElement.querySelectorAll(":scope > .tree-item-wrapper")];
      return siblings.indexOf(wrapper);
    });
  }

  async function moveRequestToFolder(name, destination) {
    await openRequestContextMenu(name);
    await clickMenuItem("Move to folder");
    await contextMenu.getByRole("button", { name: destination, exact: true }).click();
  }

  async function drag(source, target, position = { x: 10, y: 5 }) {
    await source.scrollIntoViewIfNeeded();
    await target.scrollIntoViewIfNeeded();
    const sourceBox = await source.boundingBox();
    const targetBox = await target.boundingBox();
    assert.ok(sourceBox && targetBox, "Drag source and destination must be visible.");
    await page.mouse.move(
      sourceBox.x + sourceBox.width / 2,
      sourceBox.y + sourceBox.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(targetBox.x + position.x, targetBox.y + position.y, { steps: 15 });
    await page.mouse.up();
  }

  try {
    const adapter = createDownloadablesAdapter(runtime);
    await adapter.visit();
    const fileUrl = await findDownloadFile(workspaceFile);
    assert.ok(fileUrl, `Missing regression fixture: ${workspaceFile}`);
    const fixture = JSON.parse(await readFile(fileUrl, "utf8"));
    const before = await adapter.state();
    await adapter.openCopy(workspaceFile);
    let importedState;
    await waitFor(async () => {
      await adapter.resolveImportConflict();
      importedState = await adapter.state();
      return adapter.imported(workspaceFile, fixture, before, importedState);
    }, `imported collection visual fixture ${workspaceFile}`);
    await adapter.assertImported(workspaceFile, fixture, before, importedState);

    if (!(await page.locator(".workspaces-panel").isVisible())) {
      await page.locator(".sidebar-icon-bar .icon-bar-top .icon-btn").first().click();
    }
    await page.locator(".workspaces-panel").waitFor({ state: "visible" });
    assert.equal(fixture.requests.length, 31, "The fixture must include at least 20 distinct requests.");

    await createFolder("Regression root folder");
    await createRequest("Regression root request", { protocol: "http" });
    await createFolder("Regression nested folder", "02 - Move & reorder lab");
    await createRequest("Regression nested MQTT request", {
      parentName: "Regression nested folder",
      protocol: "mqtt",
    });
    assert.equal(await locationOf("Regression root request"), null);

    const rootFolderList = page.locator(".draggable-list");
    const rootFolderSource = rootFolderList.locator('[data-entry-id="folder-visual-realtime"]');
    const rootFolderTarget = rootFolderList.locator('[data-entry-id="visual-root-get"]');
    const rootOrderBefore = await orderOf(rootFolderSource);
    await drag(rootFolderSource, rootFolderTarget, { x: 10, y: 5 });
    await waitFor(async () =>
      (await orderOf(rootFolderSource)) !== rootOrderBefore &&
      (await folderHeader("04 - GraphQL & realtime").evaluate(header =>
        header.closest(".tree-item-wrapper").parentElement.getAttribute("data-parent-id") === ""
      )),
    "root folder drag reordering");

    await expandFolder("02 - Move & reorder lab");
    const nestedList = page.locator('.folder-draggable-list[data-parent-id="folder-visual-move-lab"]');
    await nestedList.waitFor({ state: "visible" });
    const nestedFolderSource = nestedList.locator('[data-entry-id="folder-visual-delete-nested"]');
    const nestedFolderTarget = nestedList.locator('[data-entry-id="visual-move-post"]');
    const nestedFolderOrderBefore = await orderOf(nestedFolderSource);
    await drag(nestedFolderSource, nestedFolderTarget, { x: 10, y: 5 });
    await waitFor(async () => (await orderOf(nestedFolderSource)) < nestedFolderOrderBefore, "nested folder drag reordering");

    const nestedTarget = folderHeader("Nested target folder");
    await expandFolder("Nested target folder");
    const movableFolder = folderHeader("Regression nested folder").locator("xpath=../..");
    const targetFolderList = page.locator('.folder-draggable-list[data-parent-id="folder-visual-nested"]');
    await drag(movableFolder, targetFolderList, { x: 10, y: 5 });
    await waitFor(async () => await folderHeader("Regression nested folder").evaluate(header =>
      header.closest(".tree-item-wrapper").parentElement.getAttribute("data-parent-id") === "folder-visual-nested"
    ), "move folder into nested folder");
    const rootDropTarget = rootFolderList;
    await drag(
      folderHeader("Regression nested folder").locator("xpath=../.."),
      rootDropTarget,
      { x: 10, y: 5 },
    );
    await waitFor(async () => await folderHeader("Regression nested folder").evaluate(header =>
      header.closest(".tree-item-wrapper").parentElement.getAttribute("data-parent-id") === ""
    ), "move nested folder to root");

    await openRequestContextMenu("Root - POST JSON");
    await clickMenuItem("Copy request");
    await openFolderContextMenu("Regression root folder");
    await clickMenuItem("Paste request here");
    await expandFolder("Regression root folder");
    await requestRow("Root - POST JSON Copy").waitFor({ state: "visible" });

    await openRequestContextMenu("Root - GET echo with query params");
    await clickMenuItem("Paste request");
    await requestRow("Root - POST JSON Copy 2").waitFor({ state: "visible" });

    const rootPost = requestRow("Root - POST JSON");
    const rootGet = requestRow("Root - GET echo with query params");
    await openRequestContextMenu("Root - POST JSON");
    await clickMenuItem("Move to...");
    await clickMenuItem("Before");
    await clickRequestOrderTarget("Root - GET echo with query params");
    await waitFor(async () => (await orderOf(rootPost)) < (await orderOf(rootGet)), "root request reorder before");

    await openRequestContextMenu("Root - GET echo with query params");
    await clickMenuItem("Move to...");
    await clickMenuItem("After");
    await clickRequestOrderTarget("Root - POST JSON");
    await waitFor(async () => (await orderOf(rootGet)) > (await orderOf(rootPost)), "root request reorder after");

    const nestedRequest = requestRow("PATCH - Nested reorder target");
    const nestedDelete = requestRow("DELETE - Nested request removal target");
    await openRequestContextMenu("DELETE - Nested request removal target");
    await clickMenuItem("Move to...");
    await clickMenuItem("Before");
    await clickRequestOrderTarget("PATCH - Nested reorder target");
    await waitFor(async () => (await orderOf(nestedDelete)) < (await orderOf(nestedRequest)), "nested request reorder");

    await moveRequestToFolder("PATCH - Nested reorder target", "01 - HTTP methods & payloads");
    await expandFolder("01 - HTTP methods & payloads");
    await waitFor(async () => (await locationOf("PATCH - Nested reorder target")) === "folder-visual-http", "move request to another folder");
    await moveRequestToFolder("PATCH - Nested reorder target", "Nested target folder");
    await waitFor(async () => (await locationOf("PATCH - Nested reorder target")) === "folder-visual-nested", "move request to nested folder");
    await moveRequestToFolder("PATCH - Nested reorder target", "Root");
    await waitFor(async () => (await locationOf("PATCH - Nested reorder target")) === null, "move request back to root");

    await expandFolder("02 - Move & reorder lab");
    await expandFolder("Delete me - nested folder");
    await openRequestContextMenu("DELETE - Request in folder deletion target");
    for (const menuItem of ["Delete request", "Copy request"]) {
      assert.equal(await contextMenu.getByRole("button", { name: menuItem, exact: true }).count(), 1, `Request context menu includes ${menuItem}`);
    }
    await clickMenuItem("Delete request");
    await confirmDelete();
    await requestRow("DELETE - Request in folder deletion target").waitFor({ state: "detached" });

    await openRequestContextMenu("Root - POST JSON Copy 2");
    for (const menuItem of ["Delete request", "Copy request", "Paste request", "Move to...", "Move to folder"]) {
      assert.equal(await contextMenu.getByRole("button", { name: menuItem, exact: true }).count(), 1, `Request context menu includes ${menuItem}`);
    }
    await clickMenuItem("Delete request");
    await confirmDelete();
    await requestRow("Root - POST JSON Copy 2").waitFor({ state: "detached" });

    await openRequestContextMenu("DELETE - Nested request removal target");
    await clickMenuItem("Delete request");
    await confirmDelete();
    await requestRow("DELETE - Nested request removal target").waitFor({ state: "detached" });

    await requestRow("Regression root request").hover();
    await requestRow("Regression root request").locator('[title="Delete Request"]').click();
    await confirmDelete();
    await requestRow("Regression root request").waitFor({ state: "detached" });

    await openFolderContextMenu("Delete me - empty folder");
    assert.equal(await contextMenu.getByRole("button", { name: "Delete folder", exact: true }).count(), 1);
    assert.equal(await contextMenu.getByRole("button", { name: "Paste request here", exact: true }).count(), 1);
    await clickMenuItem("Delete folder");
    await confirmDelete();
    await folderHeader("Delete me - empty folder").waitFor({ state: "detached" });

    await expandFolder("Nested target folder");
    await expandFolder("Regression nested folder");
    await requestRow("Regression nested MQTT request").hover();
    await requestRow("Regression nested MQTT request").locator('[title="Delete Request"]').click();
    await confirmDelete();
    await requestRow("Regression nested MQTT request").waitFor({ state: "detached" });
    await folderHeader("Regression nested folder").hover();
    await folderHeader("Regression nested folder").getByRole("button", { name: "Delete Folder" }).click();
    await confirmDelete();
    await folderHeader("Regression nested folder").waitFor({ state: "detached" });

    await folderHeader("Delete me - nested folder").hover();
    await folderHeader("Delete me - nested folder").getByRole("button", { name: "Delete Folder" }).click();
    await confirmDelete();
    await folderHeader("Delete me - nested folder").waitFor({ state: "detached" });

    assert.deepEqual(applicationErrors, [], "Collection interactions must not cause application errors.");
    log("PASS collection visual tests: creation at root/nested levels, deletion, drag and context-menu ordering/movement, folder/request context menus, and 31-request multi-protocol fixture");
  } finally {
    page.off("pageerror", onPageError);
  }
}
