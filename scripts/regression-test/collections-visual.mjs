import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { findDownloadFile } from "../documentation-test/downloadables.mjs";
import { createDownloadablesAdapter } from "../documentation-test/downloadables-adapter.mjs";
import { waitFor } from "../about-test/shared.mjs";

const workspaceFile = "left-sidebar-collections-requests-visual-tests.cwsk";

export async function exerciseCollectionVisualTests(runtime, log) {
  if (!runtime.page) {
    log("SKIP collection visual tests: this desktop adapter does not expose browser DOM interaction.");
    return false;
  }

  async function exerciseContextMenuDismissal() {
    const request = "Root - GET echo with query params";
    const outsidePoint = { x: 1200, y: 1000 };

    await openRequestContextMenu(request);
    await page.keyboard.press("Escape");
    await contextMenu.waitFor({ state: "detached" });

    await openRequestContextMenu(request);
    await page.mouse.click(outsidePoint.x, outsidePoint.y);
    await contextMenu.waitFor({ state: "detached" });

    await openRequestContextMenu(request);
    await page.mouse.click(outsidePoint.x, outsidePoint.y, { button: "right" });
    await contextMenu.waitFor({ state: "detached" });

    await openFolderContextMenu("Regression root folder");
    await page.keyboard.press("Escape");
    await contextMenu.waitFor({ state: "detached" });

    const tabContextMenu = page.locator(".tab-context-menu");
    const tab = page.locator(".tab-item").first();
    await tab.click({ button: "right" });
    await tabContextMenu.waitFor({ state: "visible" });
    await page.keyboard.press("Escape");
    await tabContextMenu.waitFor({ state: "detached" });

    await tab.click({ button: "right" });
    await tabContextMenu.waitFor({ state: "visible" });
    await page.mouse.click(outsidePoint.x, outsidePoint.y);
    await tabContextMenu.waitFor({ state: "detached" });

    await tab.click({ button: "right" });
    await tabContextMenu.waitFor({ state: "visible" });
    await page.mouse.click(outsidePoint.x, outsidePoint.y, { button: "right" });
    await tabContextMenu.waitFor({ state: "detached" });
    log("PASS collection and tab context menus close on Escape and outside left/right clicks");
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
  let expectedFolderIds = [];
  const locales = {
    en: {
      rootFolder: "New root folder",
      requestRoot: "Create New Request in Root",
      requestInFolder: name => `Create New Request in "${name}"`,
      folderInFolder: name => `New folder in "${name}"`,
      subfolderAction: "New subfolder",
      requestAction: "New request",
    },
    "pt-BR": {
      rootFolder: "Nova pasta na raiz",
      requestRoot: "Criar Nova Requisição na Raiz",
      requestInFolder: name => `Criar Nova Requisição em "${name}"`,
      folderInFolder: name => `Nova pasta em "${name}"`,
      subfolderAction: "Nova subpasta",
      requestAction: "Nova requisição",
    },
    es: {
      rootFolder: "Nueva carpeta en la raíz",
      requestRoot: "Crear nueva solicitud en la raíz",
      requestInFolder: name => `Crear nueva solicitud en "${name}"`,
      folderInFolder: name => `Nueva carpeta en "${name}"`,
      subfolderAction: "Nueva subcarpeta",
      requestAction: "Nueva solicitud",
    },
    fr: {
      rootFolder: "Nouveau dossier à la racine",
      requestRoot: "Créer une nouvelle requête à la racine",
      requestInFolder: name => `Créer une nouvelle requête dans "${name}"`,
      folderInFolder: name => `Nouveau dossier dans "${name}"`,
      subfolderAction: "Nouveau sous-dossier",
      requestAction: "Nouvelle requête",
    },
    ja: {
      rootFolder: "ルートに新規フォルダ",
      requestRoot: "ルートに新しいリクエストを作成",
      requestInFolder: name => `「${name}」に新しいリクエストを作成`,
      folderInFolder: name => `「${name}」に新しいフォルダ`,
      subfolderAction: "新しいサブフォルダ",
      requestAction: "新しいリクエスト",
    },
    "zh-CN": {
      rootFolder: "在根目录新建文件夹",
      requestRoot: "在根目录创建新请求",
      requestInFolder: name => `在"${name}"中创建新请求`,
      folderInFolder: name => `在"${name}"中新建文件夹`,
      subfolderAction: "新建子文件夹",
      requestAction: "新建请求",
    },
  };
  async function currentLocale() {
    return (await page.locator("html").getAttribute("lang")) || "en";
  }
  async function localizedText(key, ...args) {
    const locale = locales[await currentLocale()] ?? locales.en;
    return typeof locale[key] === "function" ? locale[key](...args) : locale[key];
  }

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

  async function createFolder(name, parentName, { viaContextMenu = false } = {}) {
    if (parentName) {
      await expandFolder(parentName);
      const parent = folderHeader(parentName);
      if (viaContextMenu) {
        await openFolderContextMenu(parentName);
        await clickMenuItem(await localizedText("subfolderAction"));
      } else {
        await parent.getByRole("button", { name: "New Subfolder" }).click();
      }
    } else {
      await page.locator(".workspace-actions-bar .action-btn").nth(0).click();
    }
    const dialog = page.locator(".create-folder-dialog");
    await dialog.waitFor({ state: "visible" });
    const expectedTitle = parentName
      ? await localizedText("folderInFolder", parentName)
      : await localizedText("rootFolder");
    const title = dialog.locator(".save-choice-header h3");
    assert.equal(await title.innerText(), expectedTitle);
    assert.equal(
      await title.evaluate(element => element.scrollWidth <= element.clientWidth),
      true,
      "Creation modal title must wrap without horizontal overflow.",
    );
    await dialog.locator("input").fill(name);
    await dialog.locator(".save-choice-primary").click();
    await folderHeader(name).waitFor({ state: "visible" });
  }

  async function createRequest(name, { parentName, protocol = "http", viaContextMenu = false } = {}) {
    if (parentName) {
      await expandFolder(parentName);
      const parent = folderHeader(parentName);
      if (viaContextMenu) {
        await openFolderContextMenu(parentName);
        await clickMenuItem(await localizedText("requestAction"));
      } else {
        await parent.getByRole("button", { name: "New Request" }).click();
      }
    } else {
      await page.locator(".workspace-actions-bar .action-btn").nth(1).click();
    }
    const dialog = page.locator(".create-request-dialog");
    await dialog.waitFor({ state: "visible" });
    const expectedTitle = parentName
      ? await localizedText("requestInFolder", parentName)
      : await localizedText("requestRoot");
    const title = dialog.locator(".save-choice-header h3");
    assert.equal(await title.innerText(), expectedTitle);
    assert.equal(
      await title.evaluate(element => element.scrollWidth <= element.clientWidth),
      true,
      "Creation modal title must wrap without horizontal overflow.",
    );
    await dialog.locator("input").fill(name);
    await dialog.locator("select.protocol-select").selectOption(protocol);
    await dialog.locator(".save-choice-primary").click();
    await requestRow(name).waitFor({ state: "visible" });
  }

  async function assertIconState(icon, active) {
    assert.equal(await icon.getAttribute("aria-pressed"), String(active));
    assert.equal(await icon.evaluate(element => element.classList.contains("active")), active);
  }

  async function exerciseSidebarIconStates() {
    const icons = page.locator(".sidebar-icon-bar .icon-bar-top .icon-btn");
    const workspacesIcon = icons.nth(0);
    const environmentsIcon = icons.nth(1);
    const sidebar = page.locator(".left-sidebar-container");

    await assertIconState(workspacesIcon, true);
    await workspacesIcon.click();
    await assertIconState(workspacesIcon, false);
    assert.equal(await sidebar.evaluate(element => element.classList.contains("collapsed")), true);
    await page.locator(".sidebar-content-panel").waitFor({ state: "detached" });

    await workspacesIcon.click();
    await assertIconState(workspacesIcon, true);
    await page.locator(".workspaces-panel").waitFor({ state: "visible" });

    await environmentsIcon.click();
    await assertIconState(workspacesIcon, false);
    await assertIconState(environmentsIcon, true);
    assert.equal(await sidebar.evaluate(element => element.classList.contains("collapsed")), false);
    await page.locator(".workspaces-panel").waitFor({ state: "detached" });

    await environmentsIcon.click();
    await assertIconState(environmentsIcon, false);
    assert.equal(await sidebar.evaluate(element => element.classList.contains("collapsed")), true);
    await page.locator(".sidebar-content-panel").waitFor({ state: "detached" });

    await workspacesIcon.click();
    await assertIconState(workspacesIcon, true);
    await page.locator(".workspaces-panel").waitFor({ state: "visible" });
    log("PASS LeftSidebar icon states: active/inactive, panel switching, and collapse/reopen");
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

  async function folderIdOf(name) {
    return folderHeader(name).evaluate(header =>
      header.closest(".tree-item-wrapper").getAttribute("data-entry-id")
    );
  }

  async function orderOf(element) {
    return element.evaluate(item => {
      const wrapper = item.closest(".tree-item-wrapper");
      const siblings = [...wrapper.parentElement.querySelectorAll(":scope > .tree-item-wrapper")];
      return siblings.indexOf(wrapper);
    });
  }

  async function moveRequestToFolder(name, destination) {
    const sourceFolderId = await locationOf(name);
    await openRequestContextMenu(name);
    await clickMenuItem("Move to folder");
    const targetNodes = contextMenu.locator(".folder-target-node");
    const displayedFolderIds = await targetNodes.evaluateAll(nodes =>
      nodes.map(node => node.getAttribute("data-folder-id")),
    );
    assert.equal(
      displayedFolderIds.length,
      expectedFolderIds.length,
      "Move-to-folder must show every folder, including descendants of the current folder.",
    );
    assert.deepEqual(
      [...displayedFolderIds].sort(),
      [...expectedFolderIds].sort(),
      "Move-to-folder must show each destination exactly once.",
    );
    if (sourceFolderId) {
      assert.equal(
        await contextMenu.locator(`.folder-target-node[data-folder-id="${sourceFolderId}"] button`).isDisabled(),
        true,
        "The request's current folder should remain in the tree but cannot be selected.",
      );
    }
    const nestedTarget = contextMenu.locator(
      '.folder-target-node[data-folder-id="folder-visual-delete-nested"]',
    );
    const nestedParent = nestedTarget.locator("xpath=../..");
    assert.equal(
      await nestedParent.getAttribute("data-folder-id"),
      "folder-visual-move-lab",
      "Move-to-folder destinations must render nested folders as a tree.",
    );
    const nestedButton = nestedTarget.locator(".folder-target-option");
    const parentButton = contextMenu.locator(
      '.folder-target-node[data-folder-id="folder-visual-move-lab"] > .folder-target-option',
    );
    const nestedBounds = await nestedButton.boundingBox();
    const parentBounds = await parentButton.boundingBox();
    assert.ok(nestedBounds && parentBounds, "Folder destination buttons must be visible.");
    assert.ok(nestedBounds.x > parentBounds.x, "Nested folder destinations must be indented under their parent.");
    const menuStyle = await contextMenu.evaluate(element => {
      const style = getComputedStyle(element);
      return { gap: style.rowGap, padding: style.padding, borderRadius: style.borderRadius };
    });
    assert.deepEqual(menuStyle, { gap: "4px", padding: "8px", borderRadius: "8px" });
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
    await exerciseSidebarIconStates();
    assert.equal(fixture.requests.length, 31, "The fixture must include at least 20 distinct requests.");

    await createFolder("Regression root folder");
    await createRequest("Regression root request", { protocol: "http" });
    await createRequest("Regression request in root folder", {
      parentName: "Regression root folder",
      protocol: "http",
    });
    await createFolder("Regression nested folder", "02 - Move & reorder lab", {
      viaContextMenu: true,
    });
    await createRequest("Regression nested MQTT request", {
      parentName: "Regression nested folder",
      protocol: "mqtt",
      viaContextMenu: true,
    });
    assert.equal(await locationOf("Regression root request"), null);
    assert.equal(await locationOf("Regression request in root folder"), await folderIdOf("Regression root folder"));
    assert.equal(await locationOf("Regression nested MQTT request"), await folderIdOf("Regression nested folder"));
    expectedFolderIds = [
      ...fixture.folders.map(folder => folder.id),
      await folderIdOf("Regression root folder"),
      await folderIdOf("Regression nested folder"),
    ];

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

    await exerciseContextMenuDismissal();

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

    await requestRow("Regression request in root folder").hover();
    await requestRow("Regression request in root folder").locator('[title="Delete Request"]').click();
    await confirmDelete();
    await requestRow("Regression request in root folder").waitFor({ state: "detached" });
    await folderHeader("Regression root folder").hover();
    await folderHeader("Regression root folder").getByRole("button", { name: "Delete Folder" }).click();
    await confirmDelete();
    await folderHeader("Regression root folder").waitFor({ state: "detached" });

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
    log("PASS collection visual tests: sidebar icon states, root/folder/nested creation, deletion, drag and context-menu ordering/movement, folder/request context menus, and 31-request multi-protocol fixture");
  } finally {
    page.off("pageerror", onPageError);
  }
  return true;
}
