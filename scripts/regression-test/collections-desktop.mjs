import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { findDownloadFile } from "../documentation-test/downloadables.mjs";
import { createDownloadablesAdapter } from "../documentation-test/downloadables-adapter.mjs";
import { waitFor } from "../about-test/shared.mjs";
import { activateMacCollections, macTimeouts, waitForAccessibility } from "../about-test/macos.mjs";

const workspaceFile = "left-sidebar-collections-requests-visual-tests.cwsk";
const elementKey = "element-6066-11e4-a52e-4f735466cecf";

const labels = {
  rootFolder: ["New root folder", "Nova pasta na raiz", "Nouveau dossier à la racine", "Nueva carpeta en la raíz", "ルートに新規フォルダ", "在根目录新建文件夹"],
  rootRequest: ["New root request", "Nova requisição na raiz", "Nouvelle requête à la racine", "Nueva solicitud en la raíz", "ルートに新規リクエスト", "在根目录新建请求"],
  createRequestRoot: ["Create New Request in Root", "Criar Nova Requisição na Raiz", "Créer une nouvelle requête à la racine", "Crear nueva solicitud en la raíz", "ルートに新しいリクエストを作成", "在根目录创建新请求"],
  createSubfolder: ["New subfolder", "Nova subpasta", "Nouveau sous-dossier", "Nueva subcarpeta", "新しいサブフォルダ", "新建子文件夹"],
  createRequest: ["New request", "Nova requisição", "Nouvelle requête", "Nueva solicitud", "新しいリクエスト", "新建请求"],
  folderPlaceholder: ["Folder name", "Nome da pasta", "Nom du dossier", "Nombre de la carpeta", "フォルダ名", "文件夹名称"],
  requestPlaceholder: ["Request name", "Nome da requisição", "Nom de la requête", "Nombre de la solicitud", "リクエスト名", "请求名称"],
  create: ["Create", "Criar", "Créer", "Crear", "作成", "创建"],
  delete: ["Delete", "Excluir", "Supprimer", "Eliminar", "削除", "删除"],
  workspaces: ["Workspaces", "ワークスペース", "工作区"],
};
const localeIndexes = { en: 0, "pt-BR": 1, fr: 2, es: 3, ja: 4, "zh-CN": 5 };

function contextualTitles(kind, name) {
  if (kind === "root-request") return labels.createRequestRoot;
  if (kind === "folder") {
    return [
      `New folder in "${name}"`,
      `Nova pasta em "${name}"`,
      `Nouveau dossier dans "${name}"`,
      `Nueva carpeta en "${name}"`,
      `「${name}」に新しいフォルダ`,
      `在"${name}"中新建文件夹`,
    ];
  }
  return [
    `Create New Request in "${name}"`,
    `Criar Nova Requisição em "${name}"`,
    `Créer une nouvelle requête dans "${name}"`,
    `Crear nueva solicitud en "${name}"`,
    `「${name}」に新しいリクエストを作成`,
    `在"${name}"中创建新请求`,
  ];
}

function quote(value) {
  return JSON.stringify(value);
}

async function traceStep(log, description, action) {
  log(`[collections] STEP ${description}`);
  const started = performance.now();
  const result = await action();
  log(`[collections] DONE ${description} (${Math.round(performance.now() - started)} ms)`);
  return result;
}

export function createWebDriverControls(runtime, log) {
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

  async function element(selector, description = selector) {
    const found = await elements(selector);
    assert.ok(found.length, `Desktop element not found: ${description}`);
    return found[0];
  }

  async function clickElement(found) {
    await command("POST", `/element/${found[elementKey]}/click`, {});
  }

  async function click(selector, description) {
    await traceStep(log, `Click ${description}`, async () =>
      clickElement(await element(selector, description)),
    );
  }

  async function clickText(selector, text) {
    await traceStep(log, `Click "${text}"`, async () => {
      const found = await execute((query, exactText) => {
        const nodes = [...document.querySelectorAll(query)];
        return nodes.find(node => node.textContent.trim() === exactText
          || [...node.querySelectorAll("span")].some(span => span.textContent.trim() === exactText));
      }, [selector, text]);
      assert.ok(found, `Desktop text not found: ${text}`);
      await waitFor(() => execute(node => {
        if (!node.getClientRects().length || node.disabled) return false;
        // WebKitGTK's implicit scroll can leave nested targets behind the status bar.
        node.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
        const rect = node.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const hit = document.elementFromPoint(x, y);
        return x >= 0 && y >= 0 && x < innerWidth && y < innerHeight &&
          (hit === node || node.contains(hit));
      }, [found]), `desktop text "${text}" to be interactable`);
      await clickElement(found);
    });
  }

  async function waitVisible(selector, description = selector) {
    await traceStep(log, `Wait for ${description}`, () =>
      waitFor(() => execute(query => {
        const element = document.querySelector(query);
        return !!element && element.getClientRects().length > 0;
      }, [selector]), `${description} to appear in desktop app`),
    );
  }

  async function waitInteractable(selector, description = selector) {
    await waitFor(() => execute(query => {
      const element = document.querySelector(query);
      if (!element || !element.getClientRects().length) return false;
      element.scrollIntoView({ block: "nearest", inline: "nearest" });
      const rect = element.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const hit = document.elementFromPoint(x, y);
      return x >= 0 && y >= 0 && x < innerWidth && y < innerHeight &&
        (hit === element || element.contains(hit));
    }, [selector]), `${description} to be interactable`);
  }

  async function type(selector, value, description = selector) {
    await traceStep(log, `Type "${value}" into ${description}`, async () => {
      const found = await element(selector, description);
      await command("POST", `/element/${found[elementKey]}/clear`, {});
      await command("POST", `/element/${found[elementKey]}/value`, { text: value });
      // WebKitGTK may drop Shift for the first key typed after a context menu.
      const typed = await execute(query => document.querySelector(query)?.value, [selector]);
      if (typed !== value) {
        log(`[collections] Typed text was "${typed}"; restoring "${value}" through an input event`);
        await execute((query, text) => {
          const input = document.querySelector(query);
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, text);
          input.dispatchEvent(new Event("input", { bubbles: true }));
        }, [selector, value]);
      }
    });
  }

  async function select(selector, value) {
    await traceStep(log, `Select "${value}" in ${selector}`, async () => {
      await element(selector);
      await execute((query, option) => {
        const selectElement = document.querySelector(query);
        selectElement.value = option;
        selectElement.dispatchEvent(new Event("change", { bubbles: true }));
      }, [selector, value]);
    });
  }

  async function rightClick(selector, description = selector) {
    const found = await element(selector, description);
    await rightClickElementWithLog(found, description);
  }

  async function pressEscape() {
    await traceStep(log, "Press Escape", () => command("POST", "/actions", {
      actions: [{
        type: "key",
        id: "context-menu-dismissal",
        actions: [
          { type: "keyDown", value: "\uE00C" },
          { type: "keyUp", value: "\uE00C" },
        ],
      }],
    }));
    await command("DELETE", "/actions");
  }

  async function waitHidden(selector, description = selector) {
    await traceStep(log, `Wait for ${description} to close`, () =>
      waitFor(() => execute(query => !document.querySelector(query), [selector]),
        `${description} to close`),
    );
  }

  async function rightClickElement(found) {
    await command("POST", "/actions", {
      actions: [{
        type: "pointer",
        id: "collection-context-menu",
        parameters: { pointerType: "mouse" },
        actions: [
          { type: "pointerMove", duration: 0, origin: { [elementKey]: found[elementKey] }, x: 0, y: 0 },
          { type: "pointerDown", button: 2 },
          { type: "pointerUp", button: 2 },
        ],
      }],
    });
    await command("DELETE", "/actions");
  }

  async function pointerClick(selector, description, button = 0) {
    await traceStep(log, `${button === 2 ? "Right-click" : "Click"} ${description} with pointer actions`, async () => {
      const found = await element(selector, description);
      // Clicking the left padding avoids interactive controls at the element centre.
      const rect = await execute(query => document.querySelector(query).getBoundingClientRect().toJSON(), [selector]);
      await command("POST", "/actions", {
        actions: [{
          type: "pointer",
          id: "outside-pointer-click",
          parameters: { pointerType: "mouse" },
          actions: [
            { type: "pointerMove", duration: 0, origin: { [elementKey]: found[elementKey] }, x: Math.round(3 - rect.width / 2), y: 0 },
            { type: "pointerDown", button },
            { type: "pointerUp", button },
          ],
        }],
      });
      await command("DELETE", "/actions");
    });
  }

  async function rightClickElementWithLog(found, description = "desktop element") {
    await traceStep(log, `Open context menu for ${description}`, () =>
      rightClickElement(found),
    );
  }

  async function folderHeader(name) {
    const index = await execute(folderName => [...document.querySelectorAll(".folder-header")]
      .findIndex(header => header.querySelector(".folder-name")?.textContent.trim() === folderName), [name]);
    assert.ok(index >= 0, `Folder not found in desktop app: ${name}`);
    return (await elements(".folder-header"))[index];
  }

  async function isFolderExpanded(name) {
    return execute(folderName => {
      const header = [...document.querySelectorAll(".folder-header")]
        .find(item => item.querySelector(".folder-name")?.textContent.trim() === folderName);
      return !!header?.parentElement.querySelector(":scope > .folder-content");
    }, [name]);
  }

  async function expandFolder(name) {
    if (await isFolderExpanded(name)) return;
    await execute(folderName => [...document.querySelectorAll(".folder-header")]
      .find(item => item.querySelector(".folder-name")?.textContent.trim() === folderName)
      ?.scrollIntoView({ block: "center", inline: "nearest" }), [name]);
    await clickElement(await folderHeader(name));
    await waitFor(() => isFolderExpanded(name), `folder "${name}" to expand`);
  }

  async function clickFolderAction(folderName, title) {
    await traceStep(log, `Click ${title} in folder "${folderName}"`, async () => {
      const found = await execute((name, actionTitle) => {
        const header = [...document.querySelectorAll(".folder-header")]
          .find(item => item.querySelector(".folder-name")?.textContent.trim() === name);
        return header?.querySelector(`.folder-actions button[title="${actionTitle}"]`) ?? null;
      }, [folderName, title]);
      assert.ok(found, `Folder action not found: ${title} in ${folderName}`);
      await clickElement(found);
    });
  }

  async function requestRow(name) {
    const index = await execute(requestName => [...document.querySelectorAll(".request-item")]
      .findIndex(row => row.querySelector(".req-name")?.textContent.trim() === requestName), [name]);
    assert.ok(index >= 0, `Request not found in desktop app: ${name}`);
    return (await elements(".request-item"))[index];
  }

  async function menuButton(name) {
    await clickText(".collection-context-menu .context-menu-item", name);
  }

  return {
    log,
    async evaluate(fn, args = []) {
      return execute(fn, args);
    },
    async language() {
      return execute(() => document.documentElement.lang || "en");
    },
    async visible(selector) {
      return execute(query => {
        const element = document.querySelector(query);
        return !!element && element.getClientRects().length > 0;
      }, [selector]);
    },
    waitVisible,
    click,
    clickText,
    type,
    select,
    rightClick,
    pressEscape,
    waitHidden,
    pointerClick,
    rightClickElement: rightClickElementWithLog,
    folderHeader,
    expandFolder,
    requestRow,
    menuButton,
    clickFolderAction,
    async clickElement(found) {
      await traceStep(log, "Click desktop element", () => clickElement(found));
    },
    async clickInteractable(selector, description) {
      await traceStep(log, `Click ${description}`, async () => {
        await waitInteractable(selector, description);
        await clickElement(await element(selector, description));
      });
    },
    async count(selector) {
      return (await elements(selector)).length;
    },
    async text(selector) {
      return execute(query => document.querySelector(query)?.innerText ?? "", [selector]);
    },
    async hasText(selector, text) {
      return execute((query, expected) => [...document.querySelectorAll(query)]
        .some(element => element.innerText.trim() === expected), [selector, text]);
    },
  };
}

export function createMacControls(runtime, log) {
  const {
    appleScript,
    clickButton,
    clickAccessibilityElement,
    findAccessibilityElement,
    hasAccessibilityElement,
    movePointer,
    clickPointer,
    pressKey,
    windowRect,
  } = runtime;

  async function clickAccessibleButton(candidates, description = candidates.join(" / ")) {
    return traceStep(log, `Click ${description}`, async () => {
    let activated;
    await waitForAccessibility(async () => {
      activated = await clickAccessibilityElement({ names: candidates, roles: ["AXButton"] });
      return true;
    }, `activate desktop button ${description}`);
    if (activated) return;
    const bounds = await appleScript(`
      set frontmost to true
      set uiElements to entire contents of front window
      set bestBounds to ""
      set bestRank to 2
      set bestX to 999999
      repeat with uiElement in uiElements
        if role of uiElement is "AXButton" then
          set buttonRank to 2
          try
            set buttonName to name of uiElement as text
            repeat with candidate in {${candidates.map(quote).join(", ")}}
              set candidateText to candidate as text
              if buttonName is candidateText then set buttonRank to 0
              if buttonName contains candidateText and buttonRank > 1 then set buttonRank to 1
            end repeat
          end try
          try
            set buttonDescription to description of uiElement as text
            repeat with candidate in {${candidates.map(quote).join(", ")}}
              set candidateText to candidate as text
              if buttonDescription is candidateText then set buttonRank to 0
              if buttonDescription contains candidateText and buttonRank > 1 then set buttonRank to 1
            end repeat
          end try
          if buttonRank < 2 then
            try
              set itemPosition to position of uiElement
              set itemSize to size of uiElement
              set itemX to item 1 of itemPosition
              if (item 1 of itemSize) > 0 and (item 2 of itemSize) > 0 then
                if buttonRank < bestRank or (buttonRank is bestRank and itemX < bestX) then
                  set bestRank to buttonRank
                  set bestX to itemX
                  set bestBounds to (item 1 of itemPosition as text) & "," & (item 2 of itemPosition as text) & "," & (item 1 of itemSize as text) & "," & (item 2 of itemSize as text)
                end if
              end if
            end try
          end if
        end if
      end repeat
      return bestBounds
    `);
    if (!bounds) {
      const fallback = candidates.map(candidate =>
        `name of uiElement is ${quote(candidate)} or description of uiElement is ${quote(candidate)}`
      ).join(" or ");
      await clickButton(fallback);
      return;
    }
    const [x, y, width, height] = bounds.split(",").map(Number);
    if (![x, y, width, height].every(Number.isFinite)) throw new Error(`Invalid desktop button bounds: ${description} (${bounds})`);
    const clickX = Math.round(x + width / 2);
    const clickY = Math.round(y + height / 2);
    await clickPointer(clickX, clickY);
    return { x: clickX, y: clickY };
    });
  }

  async function accessibleTextBounds(text) {
    const bounds = await appleScript(`
      set uiElements to entire contents of front window
      repeat with uiElement in uiElements
        if role of uiElement is "AXStaticText" then
          if (value of uiElement as text) is ${quote(text)} then
            set itemPosition to position of uiElement
            set itemSize to size of uiElement
            return (item 1 of itemPosition as text) & "," & (item 2 of itemPosition as text) & "," & (item 1 of itemSize as text) & "," & (item 2 of itemSize as text)
          end if
        end if
      end repeat
      error "Desktop text bounds not found: ${text.replaceAll('"', '\\"')}"
    `);
    const [x, y, width, height] = bounds.split(",").map(Number);
    if (![x, y, width, height].every(Number.isFinite)) throw new Error(`Invalid accessibility bounds for ${text}: ${bounds}`);
    return { x, y, width, height };
  }

  async function clickAccessibleText(text) {
    await traceStep(log, `Click "${text}"`, async () => {
      const { x, y, width, height } = await accessibleTextBounds(text);
      await clickPointer(Math.round(x + width / 2), Math.round(y + height / 2));
    });
  }

  async function hoverAccessibleText(text) {
    await traceStep(log, `Move pointer over "${text}"`, async () => {
      const { x, y, width, height } = await accessibleTextBounds(text);
      await movePointer(Math.round(x + width / 2), Math.round(y + height / 2));
    });
  }

  async function rightClickAccessibleText(text) {
    await traceStep(log, `Open context menu for "${text}"`, async () => {
      const { x, y, width, height } = await accessibleTextBounds(text);
      const clickX = Math.round(x + width / 2);
      const clickY = Math.round(y + height / 2);
      await clickPointer(clickX, clickY, "right");
    });
  }

  async function rightClickTab(text) {
    await traceStep(log, `Open tab context menu for "${text}"`, async () => {
      const bounds = await appleScript(`
        set uiElements to entire contents of front window
        set bestBounds to ""
        set bestY to 999999
        repeat with uiElement in uiElements
          if role of uiElement is "AXStaticText" then
            try
              if (value of uiElement as text) is ${quote(text)} then
                set itemPosition to position of uiElement
                set itemSize to size of uiElement
                if (item 2 of itemPosition) < bestY and (item 1 of itemSize) > 0 then
                  set bestY to item 2 of itemPosition
                  set bestBounds to (item 1 of itemPosition as text) & "," & (item 2 of itemPosition as text) & "," & (item 1 of itemSize as text) & "," & (item 2 of itemSize as text)
                end if
              end if
            end try
          end if
        end repeat
        return bestBounds
      `);
      const [x, y, width, height] = bounds.split(",").map(Number);
      if (![x, y, width, height].every(Number.isFinite)) {
        throw new Error(`Tab label bounds not found: ${text}`);
      }
      await clickPointer(Math.round(x + width / 2), Math.round(y + height / 2), "right");
    });
  }

  async function fillAccessibleField(candidates, value, identifier = "") {
    await traceStep(log, `Enter "${value}" in dialog`, () => waitForAccessibility(async () => {
      return (await appleScript(`
        set uiElements to entire contents of front window
        repeat with uiElement in uiElements
          if role of uiElement is "AXTextField" then
            set matchesField to false
            if ${quote(identifier)} is not "" then
              try
                set matchesField to (value of attribute "AXDOMIdentifier" of uiElement is ${quote(identifier)})
              end try
            end if
            if matchesField or (name of uiElement as text) is in {${candidates.map(quote).join(", ")}} or (description of uiElement as text) is in {${candidates.map(quote).join(", ")}} then
              set frontmost to true
              set focused of uiElement to true
              keystroke "a" using {command down}
              keystroke ${quote(value)}
              key code 48
              if (value of uiElement as text) is ${quote(value)} then return "filled"
              error "Collection dialog field did not retain the expected text: ${value}"
            end if
          end if
        end repeat
        return "missing"
      `)) === "filled";
    }, `enter desktop dialog text ${value}`));
  }

  async function confirmDialog(candidates, description) {
    await traceStep(log, description, () => waitForAccessibility(async () =>
      (await appleScript(`
        set uiElements to entire contents of front window
        repeat with uiElement in uiElements
          if role of uiElement is "AXGroup" and subrole of uiElement is "AXApplicationDialog" then
            set dialogElements to entire contents of uiElement
            repeat with dialogElement in dialogElements
              if role of dialogElement is "AXButton" then
                if (name of dialogElement as text) is in {${candidates.map(quote).join(", ")}} then
                  if not enabled of dialogElement then return "waiting"
                  set frontmost to true
                  perform action "AXPress" of dialogElement
                  return "confirmed"
                end if
              end if
            end repeat
          end if
        end repeat
        return "missing"
      `)) === "confirmed", `enabled dialog confirmation: ${description}`));
  }

  async function waitText(text) {
    await traceStep(log, `Wait for text "${text}"`, () => waitForAccessibility(async () => (await appleScript(`
        set uiElements to entire contents of front window
        repeat with uiElement in uiElements
          if role of uiElement is "AXStaticText" and (value of uiElement as text) is ${quote(text)} then return "visible"
        end repeat
        return "hidden"
      `)) === "visible", `desktop text "${text}"`));
  }

  async function waitTextIn(candidates, description) {
    await traceStep(log, `Wait for ${description}`, () => waitForAccessibility(async () =>
      await hasAccessibilityElement({
        names: candidates,
        roles: ["AXHeading", "AXStaticText"],
        contains: true,
      }), `desktop ${description}`));
  }

  async function matchingButtons(candidateGroups, exact = true) {
    const output = await appleScript(`
      set candidateGroups to {${candidateGroups.map(candidates =>
        `{${candidates.map(quote).join(", ")}}`).join(", ")}}
      set matchedGroups to {}
      set uiElements to entire contents of front window
      repeat with uiElement in uiElements
        if role of uiElement is "AXButton" then
          set buttonName to name of uiElement as text
          set buttonDescription to description of uiElement as text
          repeat with groupIndex from 1 to count candidateGroups
            if groupIndex is not in matchedGroups then
              repeat with candidate in (item groupIndex of candidateGroups)
                set candidateText to candidate as text
                considering case
                  if ${exact
                    ? "buttonName is candidateText or buttonDescription is candidateText"
                    : "buttonName contains candidateText or buttonDescription contains candidateText"} then
                    set end of matchedGroups to groupIndex
                    exit repeat
                  end if
                end considering
              end repeat
            end if
          end repeat
          if (count matchedGroups) is (count candidateGroups) then exit repeat
        end if
      end repeat
      set output to ""
      repeat with groupIndex in matchedGroups
        set output to output & (groupIndex as text) & ","
      end repeat
      return output
    `);
    return new Set(output.split(",").filter(Boolean).map(Number));
  }

  async function waitButtons(candidateGroups, description, timeout = macTimeouts.ui) {
    await traceStep(log, `Wait for buttons ${description}`, () =>
      waitForAccessibility(async () => {
        const matches = await matchingButtons(candidateGroups);
        return matches.size === candidateGroups.length;
      }, `desktop buttons ${description}: ${candidateGroups.map(group => group.join(" / ")).join(", ")}`, timeout),
    );
  }

  async function waitButton(candidates, description = candidates.join(" / "), timeout) {
    await waitButtons([candidates], description, timeout);
  }

  async function hasRootFolderButton() {
    return hasAccessibilityElement({
      identifier: "create-root-folder",
      roles: ["AXButton"],
    });
  }

  async function waitRootFolderButton(timeout = macTimeouts.ui) {
    await traceStep(log, "Wait for New root folder", () =>
      waitForAccessibility(
        hasRootFolderButton,
        "desktop New root folder button",
        timeout,
      ),
    );
  }

  async function waitFolderContextAction(identifier, description, timeout = macTimeouts.ui) {
    await traceStep(log, `Wait for ${description}`, () =>
      waitForAccessibility(
        () => hasAccessibilityElement({ identifier, roles: ["AXButton"] }),
        `desktop ${description}`,
        timeout,
      ),
    );
  }

  async function clickFolderContextAction(identifier, description) {
    await traceStep(log, `Click ${description}`, () =>
      waitForAccessibility(
        () => clickAccessibilityElement({ identifier, roles: ["AXButton"] }),
        `activate desktop ${description}`,
      ));
  }

  async function hasButton(candidates) {
    return traceStep(log, `Check for button ${candidates.join(" / ")}`, async () =>
      (await matchingButtons([candidates])).has(1),
    );
  }

  async function sidebarExpandedState() {
    return appleScript(`
      set uiElements to entire contents of front window
      repeat with uiElement in uiElements
        if role of uiElement is "AXCheckBox" then
          try
            if value of attribute "AXDOMIdentifier" of uiElement is "sidebar-visibility-toggle" then
              return value of uiElement as text
            end if
          end try
        end if
      end repeat
      return "missing"
    `);
  }

  async function setSidebarExpanded(expanded) {
    await traceStep(log, `Set sidebar expanded=${expanded}`, async () => {
      const expected = expanded ? "1" : "0";
      const current = await sidebarExpandedState();
      if (current !== expected) {
        assert.notEqual(current, "missing", "Sidebar visibility toggle was not accessible.");
        assert.ok(
          await clickAccessibilityElement({
            identifier: "sidebar-visibility-toggle",
            roles: ["AXCheckBox"],
          }),
          "Sidebar visibility toggle could not be activated.",
        );
      }
      await waitForAccessibility(
        async () => (await sidebarExpandedState()) === expected,
        `sidebar to be ${expanded ? "expanded" : "collapsed"}`,
      );
    });
  }

  async function pressEscape() {
    await traceStep(log, "Press Escape", async () => {
      await appleScript("set frontmost to true\ndelay 0.2");
      await pressKey(53);
    });
  }

  async function clickOutsideContextMenu(button = "left") {
    await traceStep(log, `Click outside context menu with ${button} button`, async () => {
      const window = await windowRect();
      await clickPointer(
        Math.round(window.x + window.width / 2),
        Math.round(window.y + 22),
        button,
      );
    });
  }

  async function waitNoButton(candidates) {
    await traceStep(log, `Wait for context-menu button ${candidates.join(" / ")} to disappear`, () =>
      waitForAccessibility(async () => !(await matchingButtons([candidates], true)).has(1),
        `desktop context-menu button ${candidates.join(" / ")} to disappear`),
    );
  }

  async function waitTabContextMenu(open) {
    await traceStep(log, `Wait for tab context menu to ${open ? "open" : "close"}`, () =>
      waitForAccessibility(async () =>
        (await hasAccessibilityElement({
          identifier: "tab-context-close",
          roles: ["AXButton"],
        })) === open,
      `desktop tab context menu to ${open ? "open" : "close"}`),
    );
  }

  return {
    click: clickAccessibleButton,
    clickText: clickAccessibleText,
    hoverText: hoverAccessibleText,
    rightClick: rightClickAccessibleText,
    rightClickTab,
    fill: fillAccessibleField,
    confirmDialog,
    waitText,
    waitTextIn,
    waitButton,
    hasRootFolderButton,
    waitRootFolderButton,
    waitFolderContextAction,
    clickFolderContextAction,
    waitButtons,
    hasButton,
    setSidebarExpanded,
    pressEscape,
    clickOutsideContextMenu,
    waitNoButton,
    waitTabContextMenu,
  };
}

async function importWorkspace(runtime, log) {
  const adapter = createDownloadablesAdapter(runtime);
  log("[collections] STEP Open the visual collection fixture");
  await adapter.visit();
  const fileUrl = await findDownloadFile(workspaceFile);
  assert.ok(fileUrl, `Missing collection test fixture: ${workspaceFile}`);
  const fixture = JSON.parse(await readFile(fileUrl, "utf8"));
  const before = await adapter.state();
  log("[collections] STEP Import the visual collection fixture");
  await adapter.openCopy(workspaceFile);
  let imported;
  await waitFor(async () => {
    await adapter.resolveImportConflict();
    imported = await adapter.state();
    return adapter.imported(workspaceFile, fixture, before, imported);
  }, `desktop import of ${workspaceFile}`);
  await adapter.assertImported(workspaceFile, fixture, before, imported);
  if (runtime.appleScript) await adapter.closeDocumentation();
  log("[collections] DONE Import the visual collection fixture");
  return adapter;
}

async function runWebDriverScenario(runtime, log) {
  const ui = createWebDriverControls(runtime, log);
  const language = await ui.language();
  const localeIndex = localeIndexes[language] ?? 0;
  await importWorkspace(runtime, log);
  const fixtureUrl = await findDownloadFile(workspaceFile);
  const fixture = JSON.parse(await readFile(fixtureUrl, "utf8"));
  if (!(await ui.visible(".workspaces-panel"))) {
    await ui.click(".sidebar-icon-bar .icon-bar-top .icon-btn", "Collections sidebar icon");
  }
  await ui.waitVisible(".workspaces-panel", "Collections panel");

  const icons = ".sidebar-icon-bar .icon-bar-top .icon-btn";
  const workspaceIcon = `${icons}:nth-child(1)`;
  const environmentIcon = `${icons}:nth-child(2)`;
  const pressed = index => ui.evaluate((buttonSelector, buttonIndex) =>
    document.querySelectorAll(buttonSelector)[buttonIndex]?.getAttribute("aria-pressed"),
  [icons, index]);
  assert.equal(await pressed(0), "true");
  await ui.clickInteractable(workspaceIcon, "Collections sidebar icon");
  assert.equal(await pressed(0), "false");
  assert.equal(await ui.visible(".sidebar-content-panel"), false);
  await ui.clickInteractable(workspaceIcon, "Collections sidebar icon");
  await ui.waitVisible(".workspaces-panel");
  await ui.clickInteractable(environmentIcon, "Environments sidebar icon");
  assert.equal(await pressed(0), "false");
  assert.equal(await pressed(1), "true");
  await ui.clickInteractable(environmentIcon, "Environments sidebar icon");
  assert.equal(await ui.visible(".sidebar-content-panel"), false);
  await ui.clickInteractable(workspaceIcon, "Collections sidebar icon");
  await ui.waitVisible(".workspaces-panel");
  log("PASS desktop sidebar icon activation, panel switching, and collapse/reopen");

  await ui.click(".workspace-actions-bar .action-btn:nth-child(1)", "New root folder button");
  await ui.waitVisible(".create-folder-dialog");
  await ui.type(".create-folder-dialog input", "Desktop root folder");
  await ui.click(".create-folder-dialog .save-choice-primary", "Create root folder");
  await ui.waitVisible(".folder-header", "new root folder");

  await ui.click(".workspace-actions-bar .action-btn:nth-child(2)", "New root request button");
  await ui.waitVisible(".create-request-dialog");
  assert.equal(
    await ui.text(".create-request-dialog .save-choice-header h3"),
    contextualTitles("root-request")[localeIndex],
    "Root request modal should identify the root destination.",
  );
  await ui.type(".create-request-dialog input", "Desktop root request");
  await ui.click(".create-request-dialog .save-choice-primary", "Create root request");
  await ui.waitVisible(".request-item", "new root request");

  await ui.rightClickElement(await ui.folderHeader("Desktop root folder"));
  await ui.waitVisible(".collection-context-menu", "Folder context menu");
  await ui.menuButton(labels.createSubfolder[localeIndex]);
  await ui.waitVisible(".create-folder-dialog");
  assert.equal(
    await ui.text(".create-folder-dialog .save-choice-header h3"),
    contextualTitles("folder", "Desktop root folder")[localeIndex],
    "Subfolder modal should identify its parent folder.",
  );
  await ui.type(".create-folder-dialog input", "Desktop nested folder");
  await ui.click(".create-folder-dialog .save-choice-primary", "Create nested folder");
  await ui.waitVisible(".folder-header", "new nested folder");

  await ui.expandFolder("Desktop root folder");
  await ui.rightClickElement(await ui.folderHeader("Desktop root folder"));
  await ui.menuButton(labels.createRequest[localeIndex]);
  await ui.waitVisible(".create-request-dialog");
  assert.equal(
    await ui.text(".create-request-dialog .save-choice-header h3"),
    contextualTitles("request", "Desktop root folder")[localeIndex],
    "Folder request modal should identify its parent folder.",
  );
  await ui.type(".create-request-dialog input", "Desktop folder request");
  await ui.click(".create-request-dialog .save-choice-primary", "Create folder request");
  await waitVisibleText(ui, ".req-name", "Desktop folder request");

  await ui.rightClickElement(await ui.folderHeader("Desktop nested folder"));
  await ui.menuButton(labels.createRequest[localeIndex]);
  await ui.waitVisible(".create-request-dialog");
  assert.equal(
    await ui.text(".create-request-dialog .save-choice-header h3"),
    contextualTitles("request", "Desktop nested folder")[localeIndex],
    "Nested request modal should identify its parent folder.",
  );
  await ui.type(".create-request-dialog input", "Desktop nested request");
  await ui.click(".create-request-dialog .save-choice-primary", "Create nested request");
  await ui.expandFolder("Desktop nested folder");
  await waitVisibleText(ui, ".req-name", "Desktop nested request");

  await ui.rightClickElement(await ui.requestRow("Desktop root request"));
  await ui.waitVisible(".collection-context-menu", "Request context menu");
  for (const label of ["Delete request", "Copy request", "Move to...", "Move to folder"]) {
    assert.ok((await ui.text(".collection-context-menu")).includes(label), `Request context menu contains ${label}`);
  }
  await ui.menuButton("Copy request");
  await ui.rightClickElement(await ui.folderHeader("Desktop root folder"));
  await ui.waitVisible(".collection-context-menu", "Folder context menu");
  assert.ok((await ui.text(".collection-context-menu")).includes("Delete folder"));
  assert.ok((await ui.text(".collection-context-menu")).includes("Paste request here"));
  await ui.menuButton("Paste request here");
  await ui.expandFolder("Desktop root folder");
  await waitVisibleText(ui, ".req-name", "Desktop root request Copy");

  await ui.rightClickElement(await ui.requestRow("Desktop root request"));
  await ui.menuButton("Paste request");
  await waitVisibleText(ui, ".req-name", "Desktop root request Copy 2");

  await ui.rightClickElement(await ui.requestRow("Desktop root request"));
  await ui.menuButton("Move to...");
  await ui.menuButton("Before");
  await ui.menuButton("Root - GET echo with query params");
  await ui.rightClickElement(await ui.requestRow("Desktop root request"));
  await ui.menuButton("Move to...");
  await ui.menuButton("After");
  await ui.menuButton("Root - GET echo with query params");

  await ui.rightClickElement(await ui.requestRow("Desktop root request"));
  await ui.menuButton("Move to folder");
  const expectedFolderIds = [
    ...fixture.folders.map(folder => folder.id),
    await ui.evaluate(() => [...document.querySelectorAll(".folder-header")]
      .find(header => header.querySelector(".folder-name")?.textContent.trim() === "Desktop root folder")
      ?.closest(".tree-item-wrapper")?.getAttribute("data-entry-id")),
    await ui.evaluate(() => [...document.querySelectorAll(".folder-header")]
      .find(header => header.querySelector(".folder-name")?.textContent.trim() === "Desktop nested folder")
      ?.closest(".tree-item-wrapper")?.getAttribute("data-entry-id")),
  ];
  const displayedFolderIds = await ui.evaluate(() =>
    [...document.querySelectorAll(".collection-context-menu .folder-target-node")]
      .map(node => node.getAttribute("data-folder-id")),
  );
  assert.equal(displayedFolderIds.length, expectedFolderIds.length);
  assert.deepEqual([...displayedFolderIds].sort(), [...expectedFolderIds].sort());
  const targetPresentation = await ui.evaluate(() => {
    const menu = document.querySelector(".collection-context-menu");
    const nested = document.querySelector(
      '.folder-target-node[data-folder-id="folder-visual-nested"] .folder-target-option',
    );
    const parent = document.querySelector(
      '.folder-target-node[data-folder-id="folder-visual-move-lab"] > .folder-target-option',
    );
    const style = getComputedStyle(menu);
    return {
      gap: style.rowGap,
      padding: style.padding,
      borderRadius: style.borderRadius,
      nestedX: nested?.getBoundingClientRect().x,
      parentX: parent?.getBoundingClientRect().x,
    };
  });
  assert.deepEqual(
    { gap: targetPresentation.gap, padding: targetPresentation.padding, borderRadius: targetPresentation.borderRadius },
    { gap: "4px", padding: "8px", borderRadius: "8px" },
  );
  assert.ok(targetPresentation.nestedX > targetPresentation.parentX, "Nested destinations must be indented.");
  const nestedTreeParent = await ui.evaluate(() => {
    const node = document.querySelector(
      '.folder-target-node[data-folder-id="folder-visual-nested"]',
    );
    return node?.parentElement?.parentElement?.getAttribute("data-folder-id") ?? null;
  });
  assert.equal(nestedTreeParent, "folder-visual-move-lab", "Folder destinations should be nested in a directory tree.");
  await ui.menuButton("Desktop nested folder");
  await ui.rightClickElement(await ui.requestRow("Desktop root request"));
  await ui.menuButton("Move to folder");
  await ui.menuButton("Root");

  await ui.rightClickElement(await ui.requestRow("Desktop root request Copy 2"));
  await ui.menuButton("Move to folder");
  await ui.menuButton("Desktop nested folder");
  await ui.expandFolder("Desktop root folder");
  await ui.expandFolder("Desktop nested folder");
  await waitVisibleText(ui, ".req-name", "Desktop root request Copy 2");
  await ui.rightClickElement(await ui.requestRow("Desktop root request Copy 2"));
  await ui.menuButton("Move to folder");
  const disabledCurrentFolder = await ui.evaluate(() =>
    [...document.querySelectorAll(".folder-target-node")]
      .find(node => node.querySelector(".folder-target-name")?.textContent.trim() === "Desktop nested folder")
      ?.querySelector("button")?.disabled,
  );
  assert.equal(disabledCurrentFolder, true, "Current folder remains visible but is not selectable.");
  await ui.menuButton("Root");
  await waitFor(() => ui.evaluate(() => {
    const row = [...document.querySelectorAll(".request-item")]
      .find(item => item.querySelector(".req-name")?.textContent.trim() === "Desktop root request Copy 2");
    return row?.closest(".tree-item-wrapper")?.parentElement?.getAttribute("data-parent-id") === "";
  }), "second pasted request to move back to the collection root");

  // The header centre is a native drag region, which can swallow WebDriver clicks.
  const outsideTarget = ".app-status-bar";
  await ui.rightClickElement(await ui.requestRow("Desktop root request"));
  await ui.pressEscape();
  await ui.waitHidden(".collection-context-menu", "request context menu");
  await ui.rightClickElement(await ui.requestRow("Desktop root request"));
  await ui.pointerClick(outsideTarget, "outside request context menu");
  await ui.waitHidden(".collection-context-menu", "request context menu");
  await ui.rightClickElement(await ui.requestRow("Desktop root request"));
  await ui.pointerClick(outsideTarget, "outside request context menu", 2);
  await ui.waitHidden(".collection-context-menu", "request context menu");

  await ui.rightClick(".tabs-shell .tab-item.active", "tab context menu");
  await ui.waitVisible(".tab-context-menu", "tab context menu");
  await ui.pressEscape();
  await ui.waitHidden(".tab-context-menu", "tab context menu");
  await ui.rightClick(".tabs-shell .tab-item.active", "tab context menu");
  await ui.waitVisible(".tab-context-menu", "tab context menu");
  await ui.pointerClick(outsideTarget, "outside tab context menu");
  await ui.waitHidden(".tab-context-menu", "tab context menu");
  await ui.rightClick(".tabs-shell .tab-item.active", "tab context menu");
  await ui.waitVisible(".tab-context-menu", "tab context menu");
  await ui.pointerClick(outsideTarget, "outside tab context menu", 2);
  await ui.waitHidden(".tab-context-menu", "tab context menu");

  await ui.rightClickElement(await ui.folderHeader("Desktop root folder"));
  await ui.pressEscape();
  await ui.waitHidden(".collection-context-menu", "folder context menu");
  await ui.expandFolder("Desktop root folder");
  await ui.rightClickElement(await ui.requestRow("Desktop root request Copy"));
  await ui.menuButton("Delete request");
  await ui.click(".save-choice-modal .base-modal-confirm-danger", "Confirm request deletion");
  await ui.rightClickElement(await ui.folderHeader("Desktop root folder"));
  await ui.menuButton("Delete folder");
  await ui.click(".save-choice-modal .base-modal-confirm-danger", "Confirm folder deletion");
  log("PASS desktop creation buttons and request/folder context menu actions");
}

async function runMacScenario(runtime, log) {
  const ui = createMacControls(runtime, log);
  await importWorkspace(runtime, log);
  const fixtureUrl = await findDownloadFile(workspaceFile);
  const fixture = JSON.parse(await readFile(fixtureUrl, "utf8"));
  if (!(await ui.hasRootFolderButton())) {
    await traceStep(log, "Activate Collections sidebar icon", () => activateMacCollections(runtime));
  }
  await ui.waitRootFolderButton();
  await ui.setSidebarExpanded(false);
  await ui.setSidebarExpanded(true);
  await ui.waitRootFolderButton();

  await ui.click(labels.rootFolder, "New root folder");
  await ui.fill(labels.folderPlaceholder, "Desktop root folder", "create-folder-name");
  await ui.confirmDialog(labels.create, "Create folder");
  await ui.waitText("Desktop root folder");

  await ui.click(labels.rootRequest, "New root request");
  await ui.fill(labels.requestPlaceholder, "Desktop root request", "create-request-name");
  await ui.confirmDialog(labels.create, "Create request");
  await ui.waitText("Desktop root request");

  await ui.clickText("Desktop root folder");
  await ui.rightClick("Desktop root folder");
  await ui.waitFolderContextAction("create-subfolder-action", "create subfolder context action");
  await ui.clickFolderContextAction("create-subfolder-action", "create subfolder context action");
  await ui.fill(labels.folderPlaceholder, "Desktop nested folder", "create-folder-name");
  await ui.confirmDialog(labels.create, "Create nested folder");
  await ui.waitText("Desktop nested folder");
  await ui.clickText("Desktop nested folder");
  await ui.rightClick("Desktop nested folder");
  await ui.waitFolderContextAction("create-request-context-action", "create request context action");
  await ui.clickFolderContextAction("create-request-context-action", "create request context action");
  await ui.waitTextIn(
    contextualTitles("request", "Desktop nested folder"),
    "nested request destination",
  );
  await ui.fill(labels.requestPlaceholder, "Desktop nested request", "create-request-name");
  await ui.confirmDialog(labels.create, "Create nested request");
  await ui.waitText("Desktop nested request");
  await ui.rightClick("Desktop root folder");
  await ui.waitFolderContextAction("create-request-context-action", "create request context action");
  await ui.clickFolderContextAction("create-request-context-action", "create request context action");
  await ui.fill(labels.requestPlaceholder, "Desktop folder request", "create-request-name");
  await ui.confirmDialog(labels.create, "Create request in root folder");
  await ui.waitText("Desktop folder request");

  await ui.rightClick("Desktop root request");
  await ui.waitButtons(
    ["Delete request", "Copy request", "Move to...", "Move to folder"].map(item => [item]),
    "request context-menu actions",
  );
  await ui.click(["Copy request"]);
  await ui.rightClick("Desktop root folder");
  await ui.waitButton(["Paste request here"], "Paste request here");
  await ui.click(["Paste request here"]);
  await ui.waitText("Desktop root request Copy");

  await ui.rightClick("Desktop root request");
  await ui.waitButton(["Paste request"], "Paste request");
  await ui.click(["Paste request"]);
  await ui.waitText("Desktop root request Copy 2");

  await ui.rightClick("Desktop root request");
  await ui.click(["Move to..."]);
  await ui.click(["Before"]);
  await ui.waitButton(["Desktop root request Copy 2"], "before target");
  await ui.click(["Desktop root request Copy 2"]);
  await ui.rightClick("Desktop root request");
  await ui.click(["Move to..."]);
  await ui.click(["After"]);
  await ui.waitButton(["Desktop root request Copy 2"], "after target");
  await ui.click(["Desktop root request Copy 2"]);

  await ui.rightClick("Desktop nested request");
  await ui.click(["Move to folder"]);
  await ui.waitButton(["Root"], "move request to root");
  await ui.click(["Root"]);
  await ui.rightClick("Desktop root request Copy 2");
  await ui.click(["Move to folder"]);
  await ui.waitButtons([
    ...fixture.folders.map(item => item.name),
    "Desktop root folder",
    "Desktop nested folder",
  ].map(folder => [folder]), "move-to-folder destinations");
  await ui.click(["Desktop nested folder"]);
  await ui.waitText("Desktop root request Copy 2");

  await ui.rightClick("Desktop root request");
  await ui.waitButton(["Delete request"], "request context menu");
  await ui.pressEscape();
  await ui.waitNoButton(["Delete request"]);
  await ui.rightClick("Desktop root request");
  await ui.clickOutsideContextMenu("left");
  await ui.waitNoButton(["Delete request"]);
  await ui.rightClick("Desktop root request");
  await ui.clickOutsideContextMenu("right");
  await ui.waitNoButton(["Delete request"]);

  await ui.rightClickTab("Desktop root request");
  await ui.waitTabContextMenu(true);
  await ui.pressEscape();
  await ui.waitTabContextMenu(false);

  await ui.rightClick("Desktop root request");
  await ui.click(["Delete request"]);
  await ui.waitButton(labels.delete, "Confirm request deletion");
  await ui.confirmDialog(labels.delete, "Confirm request deletion");
  await ui.rightClick("Desktop root folder");
  await ui.waitButton(["Delete folder"], "Delete folder");
  await ui.click(["Delete folder"]);
  await ui.waitButton(labels.delete, "Confirm folder deletion");
  await ui.confirmDialog(labels.delete, "Confirm folder deletion");
  log("PASS desktop creation buttons and request/folder context menu actions");
}

export async function exerciseDesktopCollectionTests(runtime, log) {
  if (runtime.appleScript) {
    await runMacScenario(runtime, log);
  } else {
    await runWebDriverScenario(runtime, log);
  }
}

async function waitVisibleText(ui, selector, text) {
  await traceStep(ui.log ?? (() => {}), `Wait for text "${text}"`, () =>
    waitFor(() => ui.hasText(selector, text), `desktop text "${text}"`),
  );
}
