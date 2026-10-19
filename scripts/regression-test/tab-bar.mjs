import assert from "node:assert/strict";
import { waitFor } from "../about-test/shared.mjs";
import { waitForAccessibility } from "../about-test/macos.mjs";
import { waitForWebDriverAppReady } from "../about-test/webdriver-interactions.mjs";

const elementKey = "element-6066-11e4-a52e-4f735466cecf";
const labels = {
  fileMenu: ["Requests", "Requisições", "Solicitudes", "Requêtes", "リクエスト", "请求"],
  newRequest: ["New Request", "Nova Requisição", "Nueva solicitud", "Nouvelle requête", "新規リクエスト", "新建请求"],
  requestDialog: ["New request", "Nova requisição", "Nueva solicitud", "Nouvelle requête", "新規リクエスト", "新建请求"],
  renameTab: ["Rename tab", "Renomear aba", "Renombrar pestaña", "Renommer l’onglet", "タブの名前を変更", "重命名标签页"],
  duplicateTab: ["Duplicate tab", "Duplicar aba", "Duplicar pestaña", "Dupliquer l’onglet", "タブを複製", "复制标签页"],
  closeAllTabs: ["Close all tabs", "Fechar todas as abas", "Cerrar todas las pestañas", "Fermer tous les onglets", "すべてのタブを閉じる", "关闭所有标签页"],
};

async function exerciseMacDesktopTabBar(runtime, log) {
  const { appleScript, clickPointer, windowRect } = runtime;

  async function type(text) {
    const escaped = text.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
    await appleScript(`keystroke "${escaped}"`);
  }

  async function pressReturn() {
    await appleScript("key code 36");
  }

  async function pressEscape() {
    await appleScript("key code 53");
  }

  async function clearTabs() {
    await appleScript('keystroke "w" using {command down, option down}');
    await waitForAccessibility(
      async () => !(await hasNamedElement("New tab", ["AXButton"])),
      "empty desktop tab strip",
    );
  }

  async function findNamedElement(name, roles = ["AXButton"], contains = false) {
    const conditions = roles.map(role => `role of uiElement is "${role}"`).join(" or ");
    const escaped = name.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
    const nameMatch = contains
      ? `(name of uiElement as text) contains "${escaped}"`
      : `(name of uiElement as text) is "${escaped}"`;
    return appleScript(`
      set uiElements to entire contents of front window
      repeat with uiElement in uiElements
        if (${conditions}) then
          try
            if ${nameMatch} then
              set itemPosition to position of uiElement
              set itemSize to size of uiElement
              return (item 1 of itemPosition as text) & "," & (item 2 of itemPosition as text) & "," & (item 1 of itemSize as text) & "," & (item 2 of itemSize as text)
            end if
          end try
        end if
      end repeat
      return ""
    `);
  }

  async function findNamedElementIn(names, roles, contains = false) {
    for (const name of names) {
      const result = await findNamedElement(name, roles, contains);
      if (result) return result;
    }
    return "";
  }

  async function clickNamedElement(name, roles) {
    const result = await findNamedElement(name, roles);
    assert.ok(result, `Desktop control not found: ${name}`);
    const bounds = result.split(",").map(Number);
    assert.equal(bounds.length, 4);
    await clickPointer(bounds[0] + bounds[2] / 2, bounds[1] + bounds[3] / 2);
  }

  async function clickNamedElementIn(names, roles, contains = false) {
    const result = await findNamedElementIn(names, roles, contains);
    assert.ok(result, `Desktop control not found: ${names.join(" / ")}`);
    const bounds = result.split(",").map(Number);
    await clickPointer(bounds[0] + bounds[2] / 2, bounds[1] + bounds[3] / 2);
  }

  async function hasNamedElement(name, roles = ["AXButton", "AXStaticText", "AXHeading"]) {
    const escaped = name.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
    return (await appleScript(`
      set uiElements to entire contents of front window
      repeat with uiElement in uiElements
        if role of uiElement is in {${roles.map(role => `"${role}"`).join(", ")}} then
          try
            if (name of uiElement as text) contains "${escaped}" then return "true"
          end try
        end if
      end repeat
      return "false"
    `)) === "true";
  }

  async function hasNamedElementIn(names, roles, contains = false) {
    return Boolean(await findNamedElementIn(names, roles, contains));
  }

  async function createRequest(name, viaPlus = false) {
    if (viaPlus) {
      await clickNamedElement("New tab", ["AXButton"]);
    } else {
      await clickNamedElementIn(labels.fileMenu, ["AXButton"]);
      await waitForAccessibility(
        async () => Boolean(await findNamedElementIn(labels.newRequest, ["AXButton", "AXMenuItem"], true)),
        "new request file-menu action",
      );
      await clickNamedElementIn(labels.newRequest, ["AXButton", "AXMenuItem"], true);
    }
    try {
      await waitForAccessibility(
        async () => (await findNamedElementIn(labels.requestDialog, ["AXHeading", "AXStaticText"])) ||
          (await findNamedElementIn(["Nome da requisição", "Request name", "Nom de la requête", "Nombre de la solicitud", "リクエスト名", "请求名称"], ["AXTextField", "AXTextArea"])),
        "new request dialog",
      );
    } catch (error) {
      const controls = await appleScript(`
        set resultText to ""
        set uiElements to entire contents of front window
        repeat with uiElement in uiElements
          if role of uiElement is in {"AXButton", "AXTextField", "AXHeading", "AXStaticText"} then
            try
              set resultText to resultText & role of uiElement & ": " & name of uiElement & linefeed
            end try
          end if
        end repeat
        return resultText
      `);
      log(`Accessibility after failed request creation: ${controls}`);
      throw error;
    }
    const fields = await appleScript(`
      set uiElements to entire contents of front window
      repeat with uiElement in uiElements
        if role of uiElement is "AXTextField" then
          try
            set value of uiElement to "${name}"
            return "filled"
          end try
        end if
      end repeat
      return "missing"
    `);
    if (fields !== "filled") {
      await clickNamedElement("", ["AXTextField"]);
      await appleScript("keystroke \"a\" using {command down}");
      await type(name);
    }
    await pressReturn();
    await waitForAccessibility(
      async () => !(await hasNamedElementIn(labels.requestDialog, ["AXHeading", "AXStaticText"])),
      `request dialog for ${name} to close`,
    );
    await waitForAccessibility(
      () => hasNamedElement(name, ["AXStaticText", "AXGroup", "AXButton"]),
      `tab ${name} to appear`,
    );
  }

  log("STEP Clear any restored tabs before starting the native desktop regression");
  await clearTabs();
  log("STEP Create the first request tab from the native desktop app");
  await createRequest("Desktop tab request 1");
  log("DONE First request is visible in the desktop tab strip");

  log("STEP Create another request using the TabBar plus control");
  await createRequest("Desktop tab request 2", true);
  assert.equal(await hasNamedElement("Desktop tab request 1"), true);
  assert.equal(await hasNamedElement("Desktop tab request 2"), true);

  const rect = await windowRect();
  await runtime.setWindowRect({ ...rect, width: Math.min(rect.width, 500) });
  log("STEP Resize the desktop window and verify tab navigation controls");
  await waitForAccessibility(
    () => hasNamedElement("Scroll tabs right", ["AXButton"]),
    "right tab scroll control after narrowing the desktop window",
  );
  await clickNamedElement("Scroll tabs right", ["AXButton"]);
  await waitForAccessibility(
    () => hasNamedElement("Scroll tabs left", ["AXButton"]),
    "left tab scroll control after navigating right",
  );
  await clickNamedElement("Scroll tabs left", ["AXButton"]);
  await waitForAccessibility(
    () => hasNamedElement("Scroll tabs right", ["AXButton"]),
    "right tab scroll control after navigating left",
  );
  assert.equal(await hasNamedElement("New tab", ["AXButton"]), true);
  assert.equal(await hasNamedElement("Export Code / cURL", ["AXButton"]), true);

  log("STEP Open the tab context menu and start a rename");
  const tabBounds = await findNamedElement("Desktop tab request 2", ["AXStaticText", "AXGroup"]);
  assert.ok(tabBounds, "Request tab title should be accessible");
  const [tabX, tabY, tabWidth, tabHeight] = tabBounds.split(",").map(Number);
  await clickPointer(tabX + tabWidth / 2, tabY + tabHeight / 2, "right");
  await waitForAccessibility(
    () => hasNamedElementIn(labels.renameTab, ["AXButton", "AXMenuItem"], true),
    "Rename tab context menu item",
  );
  await clickNamedElementIn(labels.renameTab, ["AXButton", "AXMenuItem"], true);
  await waitForAccessibility(
    () => hasNamedElement("Desktop tab request 2", ["AXTextField"]),
    "tab rename field",
  );
  await appleScript("keystroke \"a\" using {command down}");
  await type("Desktop tab renamed");
  await pressReturn();
  await waitForAccessibility(
    () => hasNamedElement("Desktop tab renamed", ["AXStaticText", "AXGroup", "AXButton"]),
    "renamed desktop tab",
  );

  log("STEP Dismiss the tab context menu with Escape");
  const renamedBounds = await findNamedElement("Desktop tab renamed", ["AXStaticText", "AXGroup"]);
  assert.ok(renamedBounds, "Renamed tab should be available for context-menu testing");
  const [renamedX, renamedY, renamedWidth, renamedHeight] = renamedBounds.split(",").map(Number);
  await clickPointer(renamedX + renamedWidth / 2, renamedY + renamedHeight / 2, "right");
  await waitForAccessibility(
    () => hasNamedElementIn(labels.closeAllTabs, ["AXButton", "AXMenuItem"], true),
    "tab context menu",
  );
  await pressEscape();
  await waitForAccessibility(
    async () => !(await hasNamedElementIn(labels.closeAllTabs, ["AXButton", "AXMenuItem"], true)),
    "context menu to close",
  );

  const finalTabBounds = await findNamedElement("Desktop tab renamed", ["AXStaticText", "AXGroup"]);
  const [finalX, finalY, finalWidth, finalHeight] = finalTabBounds.split(",").map(Number);
  await clickPointer(finalX + finalWidth / 2, finalY + finalHeight / 2, "right");
  await clickNamedElementIn(labels.closeAllTabs, ["AXButton", "AXMenuItem"], true);
  await waitForAccessibility(
    async () => !(await hasNamedElement("New tab", ["AXButton"])),
    "all desktop tabs to close",
  );
  log("PASS Native desktop TabBar plus creation, Code visibility, rename, Escape dismissal, and close-all");
}

async function exerciseWebDriverTabBar(runtime, log) {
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

  async function click(selector, description = selector) {
    log(`STEP Click ${description}`);
    const found = await element(selector, description);
    await command("POST", `/element/${found[elementKey]}/click`, {});
  }

  async function clickContextAction(names, description) {
    const index = await execute(candidates => {
      const items = [...document.querySelectorAll(".tab-context-menu .context-menu-item")];
      return items.findIndex(item => candidates.some(name => item.textContent.includes(name)));
    }, [names]);
    assert.ok(index >= 0, `${description} should be available in the context menu`);
    const items = await elements(".tab-context-menu .context-menu-item");
    log(`STEP Click ${description}`);
    await command("POST", `/element/${items[index][elementKey]}/click`, {});
  }

  async function waitVisible(selector, description = selector) {
    await waitFor(() => execute(query => {
      const item = document.querySelector(query);
      return Boolean(item && item.getClientRects().length);
    }, [selector]), `${description} visible in desktop app`);
  }

  async function waitTabCount(count) {
    await waitFor(
      () => execute(() => document.querySelectorAll(".tabs-shell .tab-item").length)
        .then(actual => actual === count),
      `${count} desktop tabs`,
    );
  }

  let expectedTabCount = 0;

  async function createRequest(name, viaPlus = false) {
    if (viaPlus) {
      await click(".tabs-shell .add-tab-btn", "TabBar +");
    } else {
      await click(".app-menu-bar .app-menu button.icon-menu-btn", "Requests menu");
      const items = await elements(".app-menu-bar .dropdown-item");
      assert.ok(items.length, "New Request menu item should be available");
      await command("POST", `/element/${items[0][elementKey]}/click`, {});
    }
    await waitVisible(".create-request-dialog input", "new request modal");
    const input = await element(".create-request-dialog input");
    await command("POST", `/element/${input[elementKey]}/clear`, {});
    await command("POST", `/element/${input[elementKey]}/value`, { text: name });
    await click(".create-request-dialog .save-choice-primary", "Create request");
    expectedTabCount += 1;
    await waitTabCount(expectedTabCount);
    await waitFor(
      () => execute(requestName =>
        [...document.querySelectorAll(".tabs-shell .tab-title")]
          .some(title => title.textContent.trim() === requestName),
      [name]),
      `desktop tab ${name}`,
    );
  }

  log("STEP Clear any tabs restored into the isolated desktop app");
  await execute(() => {
    localStorage.setItem("carteiro_open_tabs", JSON.stringify({ tabs: [], activeTabId: "" }));
  });
  await command("POST", "/refresh", {});
  await waitForWebDriverAppReady(command);
  await waitTabCount(0);

  log("STEP Create requests in the real desktop app");
  await createRequest("Desktop tab request 1");
  await createRequest("Desktop tab request 2", true);
  assert.equal(await execute(() => document.querySelectorAll(".tabs-shell .tab-item").length), 2);

  log("STEP Verify the plus and Code controls remain visible");
  assert.equal(await execute(() => getComputedStyle(document.querySelector(".add-tab-btn")).display !== "none"), true);
  assert.equal(await execute(() => getComputedStyle(document.querySelector(".code-export-btn")).display !== "none"), true);

  log("STEP Open a request tab context menu and rename the tab");
  const tab = await element('.tabs-shell .tab-item[data-tab-id]');
  await command("POST", "/actions", {
    actions: [{
      type: "pointer",
      id: "tab-context-menu",
      parameters: { pointerType: "mouse" },
      actions: [
        { type: "pointerMove", duration: 0, origin: { [elementKey]: tab[elementKey] }, x: 0, y: 0 },
        { type: "pointerDown", button: 2 },
        { type: "pointerUp", button: 2 },
      ],
    }],
  });
  await command("DELETE", "/actions");
  await waitVisible(".tab-context-menu", "tab context menu");
  await click(".tab-context-menu .context-menu-item", "Rename tab context action");
  await waitVisible(".tabs-shell .tab-title-input", "tab rename input");
  const renameInput = await element(".tabs-shell .tab-title-input");
  await command("POST", `/element/${renameInput[elementKey]}/value`, { text: "Desktop tab renamed" });
  // WebKitGTK may drop Shift for the first key typed after a context menu.
  if (await execute(() => document.querySelector(".tabs-shell .tab-title-input")?.value) !== "Desktop tab renamed") {
    log("Rename text lost its first capital letter; restoring it through an input event");
    await execute(text => {
      const input = document.querySelector(".tabs-shell .tab-title-input");
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, text);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, ["Desktop tab renamed"]);
  }
  await command("POST", "/actions", {
    actions: [{ type: "key", id: "rename-tab", actions: [
      { type: "keyDown", value: "\uE007" }, { type: "keyUp", value: "\uE007" },
    ] }],
  });
  await command("DELETE", "/actions");
  await waitFor(
    () => execute(() => [...document.querySelectorAll(".tab-title")]
      .some(title => title.textContent.trim() === "Desktop tab renamed")),
    "renamed desktop request tab",
  );

  log("STEP Verify Duplicate tab creates a copy");
  const activeTab = await element(".tabs-shell .tab-item.active");
  await command("POST", "/actions", {
    actions: [{
      type: "pointer",
      id: "duplicate-tab-context-menu",
      parameters: { pointerType: "mouse" },
      actions: [
        { type: "pointerMove", duration: 0, origin: { [elementKey]: activeTab[elementKey] }, x: 0, y: 0 },
        { type: "pointerDown", button: 2 },
        { type: "pointerUp", button: 2 },
      ],
    }],
  });
  await command("DELETE", "/actions");
  await clickContextAction(labels.duplicateTab, "Duplicate tab context action");
  await waitTabCount(3);
  assert.equal(await execute(() => [...document.querySelectorAll(".tabs-shell .tab-title")]
    .some(title => title.textContent.trim() === "Desktop tab renamed (Copy)")), true);
  await click(".tabs-shell .tab-item.active .tab-close-btn", "Close duplicated tab");
  await waitTabCount(2);

  log("STEP Exercise the 100-tab layout and horizontal overflow controls");
  await execute(() => {
    const tabs = Array.from({ length: 100 }, (_, index) => ({
      id: `desktop-regression-${index}`,
      name: `Desktop request ${index + 1}`,
      method: "GET",
      url: "",
      protocol: "http",
      queryParams: [],
      headerParams: [],
      auth: { type: "none" },
      reqBody: "",
      response: null,
      errorMsg: null,
      loading: false,
      progress: 0,
      progressState: "idle",
      preRequestScript: "",
      testScript: "",
      postRequestScript: "",
      testResult: null,
      postRequestResult: null,
    }));
    localStorage.setItem("carteiro_open_tabs", JSON.stringify({
      tabs,
      activeTabId: tabs[0].id,
    }));
  });
  await command("POST", "/refresh", {});
  await waitForWebDriverAppReady(command);
  await waitTabCount(100);
  const overflow = await execute(() => ({
    documentX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    documentY: document.documentElement.scrollHeight > document.documentElement.clientHeight,
    shellY: getComputedStyle(document.querySelector(".tabs-shell")).overflowY,
    scrollAreaY: getComputedStyle(document.querySelector(".tabs-scroll-area")).overflowY,
    scrollRight: Boolean(document.querySelector(".tabs-scroll-btn--right")),
  }));
  assert.deepEqual(overflow, {
    documentX: false,
    documentY: false,
    shellY: "hidden",
    scrollAreaY: "hidden",
    scrollRight: true,
  });
  const firstTab = await element('.tabs-shell .tab-item[data-tab-id="desktop-regression-0"]');
  await command("POST", "/actions", {
    actions: [{
      type: "pointer",
      id: "close-all-tabs-context-menu",
      parameters: { pointerType: "mouse" },
      actions: [
        { type: "pointerMove", duration: 0, origin: { [elementKey]: firstTab[elementKey] }, x: 0, y: 0 },
        { type: "pointerDown", button: 2 },
        { type: "pointerUp", button: 2 },
      ],
    }],
  });
  await command("DELETE", "/actions");
  await waitVisible(".tab-context-menu", "tab context menu for the 100-tab layout");
  await clickContextAction(labels.closeAllTabs, "Close all tabs context action");
  await waitTabCount(0);
  await waitVisible(".empty-state-container", "empty state after closing all tabs");
  log("PASS Desktop TabBar creation, rename, plus/Code visibility, 100 tabs, and overflow containment");
}

export async function exerciseTabBarRegression(runtime, log = console.log) {
  if (runtime.appleScript) {
    return exerciseMacDesktopTabBar(runtime, log);
  }
  if (runtime.command) {
    return exerciseWebDriverTabBar(runtime, log);
  }
  throw new Error("TabBar regression requires a desktop runtime.");
}
