import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createDownloadablesAdapter } from "../documentation-test/downloadables-adapter.mjs";
import { findDownloadFile } from "../documentation-test/downloadables.mjs";
import { waitFor } from "../about-test/shared.mjs";
import { activateMacCollections, waitForAccessibility } from "../about-test/macos.mjs";

const workspaceFile = "left-sidebar-collections-requests-visual-tests.cwsk";
const elementKey = "element-6066-11e4-a52e-4f735466cecf";
const folderToMove = "04 - GraphQL & realtime";
const folderTarget = "03 - Authentication & scripts";
const requestToMove = "Root - POST JSON";
const requestTarget = "Root - GET echo with query params";

async function importWorkspace(runtime, log) {
  const adapter = createDownloadablesAdapter(runtime);
  log("[collections-drag-drop] STEP Open collection fixture");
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
  }, `import of collection drag-and-drop fixture ${workspaceFile}`);
  await adapter.assertImported(workspaceFile, fixture, before, importedState);
  if (runtime.appleScript) await adapter.closeDocumentation();
  log("[collections-drag-drop] DONE Import collection fixture");
}

async function runWeb(runtime, log) {
  const page = runtime.page;
  await page.setViewportSize({ width: 1280, height: 1100 });
  if (!(await page.locator(".workspaces-panel").isVisible())) {
    log("[collections-drag-drop] STEP Activate the Collections sidebar");
    await page.locator(".sidebar-icon-bar .icon-bar-top .icon-btn").first().click();
  }
  await page.locator(".workspaces-panel").waitFor({ state: "visible" });

  const root = page.locator(".draggable-list");
  const entry = id => root.locator(`[data-entry-id="${id}"]`);
  const drag = async (source, target, label) => {
    const sourceBox = await source.boundingBox();
    const targetBox = await target.boundingBox();
    assert.ok(sourceBox && targetBox, `${label}: source and target must be visible.`);
    log(`[collections-drag-drop] STEP Drag ${label}`);
    await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(targetBox.x + 12, targetBox.y + 5, { steps: 15 });
    await page.mouse.up();
  };

  const folderSource = entry("folder-visual-realtime");
  const folderDestination = entry("folder-visual-auth");
  const folderOrderBefore = await page.evaluate(([source, target]) => {
    const index = id => {
      const element = document.querySelector(`[data-entry-id="${id}"]`);
      return [...element.parentElement.querySelectorAll(":scope > .tree-item-wrapper")].indexOf(element);
    };
    return [index(source), index(target)];
  }, ["folder-visual-realtime", "folder-visual-auth"]);
  assert.ok(folderOrderBefore[0] > folderOrderBefore[1], "The folder fixture must start after its destination.");
  await drag(folderSource, folderDestination, `folder "${folderToMove}" before "${folderTarget}"`);
  await waitFor(async () => {
    const [sourceIndex, targetIndex] = await page.evaluate(([source, target]) => {
      const index = id => {
        const element = document.querySelector(`[data-entry-id="${id}"]`);
        return [...element.parentElement.querySelectorAll(":scope > .tree-item-wrapper")].indexOf(element);
      };
      return [index(source), index(target)];
    }, ["folder-visual-realtime", "folder-visual-auth"]);
    return sourceIndex < targetIndex;
  }, "folder drag-and-drop ordering");
  log(`[collections-drag-drop] PASS Folder moved before "${folderTarget}"`);

  const requestSource = entry("visual-root-post");
  const requestDestination = entry("visual-root-get");
  const requestOrderBefore = await page.evaluate(() => {
    const index = id => {
      const element = document.querySelector(`[data-entry-id="${id}"]`);
      return [...element.parentElement.querySelectorAll(":scope > .tree-item-wrapper")].indexOf(element);
    };
    return [index("visual-root-post"), index("visual-root-get")];
  });
  assert.ok(requestOrderBefore[0] > requestOrderBefore[1], "The request fixture must start after its destination.");
  await drag(requestSource, requestDestination, `request "${requestToMove}" before "${requestTarget}"`);
  await waitFor(async () => {
    const [sourceIndex, targetIndex] = await page.evaluate(() => {
      const index = id => {
        const element = document.querySelector(`[data-entry-id="${id}"]`);
        return [...element.parentElement.querySelectorAll(":scope > .tree-item-wrapper")].indexOf(element);
      };
      return [index("visual-root-post"), index("visual-root-get")];
    });
    return sourceIndex < targetIndex;
  }, "request drag-and-drop ordering");
  log(`[collections-drag-drop] PASS Request moved before "${requestTarget}"`);
}

function createWebDriverControls(runtime, log) {
  const { command } = runtime;
  async function execute(fn, args = []) {
    return command("POST", "/execute/sync", {
      script: `return (${fn.toString()})(...arguments);`,
      args,
    });
  }
  async function elements(selector) {
    return command("POST", "/elements", { using: "css selector", value: selector });
  }
  async function drag(sourceId, targetId, description) {
    const source = (await elements(`[data-entry-id="${sourceId}"]`))[0];
    const target = (await elements(`[data-entry-id="${targetId}"]`))[0];
    assert.ok(source && target, `${description}: source and target must be present.`);
    const sourceRect = await command("GET", `/element/${source[elementKey]}/rect`);
    const targetRect = await command("GET", `/element/${target[elementKey]}/rect`);
    log(`[collections-drag-drop] STEP Drag ${description}`);
    const startX = sourceRect.x + sourceRect.width / 2;
    const startY = sourceRect.y + sourceRect.height / 2;
    const endX = targetRect.x + 12;
    const endY = targetRect.y + 5;
    const movements = Array.from({ length: 20 }, (_, index) => {
      const progress = (index + 1) / 20;
      return {
        type: "pointerMove",
        duration: 35,
        origin: "viewport",
        x: Math.round(startX + (endX - startX) * progress),
        y: Math.round(startY + (endY - startY) * progress),
      };
    });
    await command("POST", "/actions", {
      actions: [{
        type: "pointer",
        id: "collections-drag-drop",
        parameters: { pointerType: "mouse" },
        actions: [
          { type: "pointerMove", duration: 0, origin: "viewport", x: startX, y: startY },
          { type: "pointerDown", button: 0 },
          { type: "pause", duration: 250 },
          ...movements,
          { type: "pause", duration: 300 },
          { type: "pointerUp", button: 0 },
        ],
      }],
    });
    await command("DELETE", "/actions");
  }
  async function pairIndexes(sourceId, targetId) {
    return execute((source, target) => {
      const index = id => {
        const element = document.querySelector(`[data-entry-id="${id}"]`);
        return [...element.parentElement.querySelectorAll(":scope > .tree-item-wrapper")].indexOf(element);
      };
      return [index(source), index(target)];
    }, [sourceId, targetId]);
  }
  async function visible(selector) {
    return execute(query => {
      const element = document.querySelector(query);
      return !!element && element.getClientRects().length > 0;
    }, [selector]);
  }
  async function click(selector) {
    const [element] = await elements(selector);
    if (!element) throw new Error(`Desktop control not found: ${selector}`);
    await command("POST", `/element/${element[elementKey]}/click`, {});
  }
  return { drag, pairIndexes, elements, visible, click };
}

async function runWebDriver(runtime, log) {
  const ui = createWebDriverControls(runtime, log);
  if (!(await ui.visible(".workspaces-panel"))) {
    log("[collections-drag-drop] STEP Activate the Collections sidebar");
    await ui.click(".sidebar-icon-bar .icon-bar-top .icon-btn");
  }
  await waitFor(() => ui.visible(".workspaces-panel"), "Collections panel to appear in desktop app");
  const folderIds = ["folder-visual-realtime", "folder-visual-auth"];
  const requestIds = ["visual-root-post", "visual-root-get"];
  let before = await ui.pairIndexes(...folderIds);
  assert.ok(before[0] > before[1], "The folder fixture must start after its destination.");
  await ui.drag(folderIds[0], folderIds[1], `folder "${folderToMove}" before "${folderTarget}"`);
  await waitFor(async () => {
    const [source, target] = await ui.pairIndexes(...folderIds);
    return source < target;
  }, "desktop folder drag-and-drop ordering");
  log(`[collections-drag-drop] PASS Folder moved before "${folderTarget}"`);

  before = await ui.pairIndexes(...requestIds);
  assert.ok(before[0] > before[1], "The request fixture must start after its destination.");
  await ui.drag(requestIds[0], requestIds[1], `request "${requestToMove}" before "${requestTarget}"`);
  await waitFor(async () => {
    const [source, target] = await ui.pairIndexes(...requestIds);
    return source < target;
  }, "desktop request drag-and-drop ordering");
  log(`[collections-drag-drop] PASS Request moved before "${requestTarget}"`);
}

function macLabels() {
  return {
    workspaces: ["Workspaces", "Espaços de trabalho", "Espaces de travail", "Espacios de trabajo", "ワークスペース", "工作区"],
    rootFolder: ["New root folder", "Nova pasta na raiz", "Nouveau dossier à la racine", "Nueva carpeta en la raíz", "ルートに新規フォルダ", "在根目录新建文件夹"],
  };
}

async function macTextPairBounds(runtime, sourceText, targetText) {
  const output = await runtime.appleScript(`
    set sourceBounds to ""
    set targetBounds to ""
    set uiElements to entire contents of front window
    repeat with uiElement in uiElements
      if role of uiElement is "AXStaticText" then
        set labelText to value of uiElement as text
        if (labelText is ${JSON.stringify(sourceText)} and sourceBounds is "") or (labelText is ${JSON.stringify(targetText)} and targetBounds is "") then
          set itemPosition to position of uiElement
          set itemSize to size of uiElement
          set labelBounds to (item 1 of itemPosition as text) & "," & (item 2 of itemPosition as text) & "," & (item 1 of itemSize as text) & "," & (item 2 of itemSize as text)
          if labelText is ${JSON.stringify(sourceText)} then set sourceBounds to labelBounds
          if labelText is ${JSON.stringify(targetText)} then set targetBounds to labelBounds
          if sourceBounds is not "" and targetBounds is not "" then exit repeat
        end if
      end if
    end repeat
    return sourceBounds & (character id 31) & targetBounds
  `);
  const bounds = output.split("\u001f");
  assert.equal(bounds.length, 2, `Invalid accessibility pair bounds: ${output}`);
  return bounds.map((value, index) => {
    if (!value) return null;
    const values = value.split(",").map(Number);
    if (values.length !== 4 || !values.every(Number.isFinite)) {
      throw new Error(`Invalid bounds for desktop collection text "${[sourceText, targetText][index]}": ${value}`);
    }
    return { x: values[0], y: values[1], width: values[2], height: values[3] };
  });
}

async function runMac(runtime, log) {
  const labels = macLabels();
  const collectionsVisible = await runtime.appleScript(`
    set uiElements to entire contents of front window
    repeat with uiElement in uiElements
      if role of uiElement is "AXButton" then
        if (name of uiElement as text) is in {${labels.rootFolder.map(label => JSON.stringify(label)).join(", ")}} then return "yes"
        if (description of uiElement as text) is in {${labels.rootFolder.map(label => JSON.stringify(label)).join(", ")}} then return "yes"
      end if
    end repeat
    return "no"
  `);
  if (collectionsVisible !== "yes") {
    log("[collections-drag-drop] STEP Activate the Collections sidebar");
    await activateMacCollections(runtime);
  }
  log("[collections-drag-drop] STEP Wait for fixture folders in the collection tree");
  await waitForAccessibility(async () => {
    const [source, destination] = await macTextPairBounds(runtime, folderToMove, folderTarget);
    return source != null && destination != null && source.y > destination.y;
  }, "folder labels to be visible in collection tree");

  const dragTexts = async (sourceText, targetText, description) => {
    const [source, target] = await macTextPairBounds(runtime, sourceText, targetText);
    assert.ok(source && target, `${description}: source and target must be visible.`);
    log(`[collections-drag-drop] STEP Drag ${description}`);
    await runtime.dragPointer(
      Math.round(source.x + source.width / 2),
      Math.round(source.y + source.height / 2),
      Math.round(target.x + target.width / 2),
      Math.round(target.y + Math.min(5, target.height / 3)),
    );
  };

  await dragTexts(folderToMove, folderTarget, `folder "${folderToMove}" before "${folderTarget}"`);
  await waitForAccessibility(async () => {
    const [source, destination] = await macTextPairBounds(runtime, folderToMove, folderTarget);
    return source != null && destination != null && source.y < destination.y;
  }, "folder drag-and-drop ordering");
  log(`[collections-drag-drop] PASS Folder moved before "${folderTarget}"`);

  await waitForAccessibility(async () => {
    const [source, destination] = await macTextPairBounds(runtime, requestToMove, requestTarget);
    return source != null && destination != null && source.y > destination.y;
  }, "request labels to be visible in collection tree");
  await dragTexts(requestToMove, requestTarget, `request "${requestToMove}" before "${requestTarget}"`);
  await waitForAccessibility(async () => {
    const [source, destination] = await macTextPairBounds(runtime, requestToMove, requestTarget);
    return source != null && destination != null && source.y < destination.y;
  }, "request drag-and-drop ordering");
  log(`[collections-drag-drop] PASS Request moved before "${requestTarget}"`);
}

export async function exerciseCollectionDragDrop(runtime, log) {
  await importWorkspace(runtime, log);
  log("[collections-drag-drop] START visual drag-and-drop checks");
  if (runtime.page) await runWeb(runtime, log);
  else if (runtime.appleScript) await runMac(runtime, log);
  else await runWebDriver(runtime, log);
  log("[collections-drag-drop] PASS folder and request drag-and-drop ordering");
}
