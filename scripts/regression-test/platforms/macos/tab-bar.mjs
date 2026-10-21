import assert from "node:assert/strict";
import { waitForAccessibility } from "../../../about-test/macos.mjs";

const labels = {
  fileMenu: ["Requests", "Requisições", "Solicitudes", "Requêtes", "リクエスト", "请求"],
  newRequest: ["New Request", "Nova Requisição", "Nueva solicitud", "Nouvelle requête", "新規リクエスト", "新建请求"],
  requestDialog: ["New request", "Nova requisição", "Nueva solicitud", "Nouvelle requête", "新規リクエスト", "新建请求"],
};

export async function exerciseMacDesktopTabBar(runtime, log) {
  const {
    appleScript,
    clickPointer,
    clickAccessibilityElement,
    findAccessibilityElement,
    hasAccessibilityElement,
    windowRect,
  } = runtime;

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
    await appleScript(`
      set frontmost to true
      set requestsMenu to missing value
      repeat with entry in menu bar items of menu bar 1
        try
          if name of entry is in {${labels.fileMenu.map(JSON.stringify).join(", ")}} then
            set requestsMenu to entry
            exit repeat
          end if
        end try
      end repeat
      if requestsMenu is missing value then error "Native Requests menu was not found."
      click requestsMenu
      set actionIndex to 0
      repeat with menuEntry in menu items of menu 1 of requestsMenu
        try
          if role of menuEntry is "AXMenuItem" then
            set actionIndex to actionIndex + 1
            if actionIndex is 4 then
              if enabled of menuEntry then
                click menuEntry
                return "closed"
              end if
              return "already empty"
            end if
          end if
        end try
      end repeat
      error "Native Close All Requests action was not found."
    `);
    await waitForAccessibility(
      async () => !(await hasNamedElement("New tab", ["AXButton"])),
      "empty desktop tab strip",
    );
  }

  async function findNamedElement(name, roles = ["AXButton"], contains = false) {
    const element = await findAccessibilityElement({ names: [name], roles, contains });
    return element
      ? `${element.x},${element.y},${element.width},${element.height}`
      : "";
  }

  async function findNamedElementIn(names, roles, contains = false) {
    const element = await findAccessibilityElement({ names, roles, contains });
    return element
      ? `${element.x},${element.y},${element.width},${element.height}`
      : "";
  }

  async function waitForStableBounds(name, roles, description) {
    let previous = "";
    let stableSamples = 0;
    let bounds = "";
    await waitForAccessibility(async () => {
      bounds = await findNamedElement(name, roles);
      stableSamples = bounds && bounds === previous ? stableSamples + 1 : 0;
      previous = bounds;
      return stableSamples >= 2;
    }, description);
    return bounds;
  }

  async function clickNamedElement(name, roles) {
    assert.ok(
      await clickAccessibilityElement({ names: [name], roles }),
      `Desktop control not found or disabled: ${name}`,
    );
  }

  async function clickNamedElementIn(names, roles, contains = false) {
    assert.ok(
      await clickAccessibilityElement({ names, roles, contains }),
      `Desktop control not found or disabled: ${names.join(" / ")}`,
    );
  }

  async function clickContextAction(identifier, description) {
    const query = { identifier, roles: ["AXButton"] };
    await waitForAccessibility(
      () => hasAccessibilityElement(query),
      `${description} context menu action`,
    );
    assert.ok(await clickAccessibilityElement(query), `Desktop action not found or disabled: ${description}`);
  }

  async function hasNamedElement(name, roles = ["AXButton", "AXStaticText", "AXHeading"]) {
    return hasAccessibilityElement({ names: [name], roles, contains: true });
  }

  async function hasNamedElementIn(names, roles, contains = false) {
    return hasAccessibilityElement({ names, roles, contains });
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
        async () => Boolean(await findAccessibilityElement({
          names: [
            ...labels.requestDialog,
            "Nome da requisição",
            "Request name",
            "Nom de la requête",
            "Nombre de la solicitud",
            "リクエスト名",
            "请求名称",
          ],
          roles: ["AXHeading", "AXStaticText", "AXTextField", "AXTextArea"],
          contains: true,
        })),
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
            set value of uiElement to ${JSON.stringify(name)}
            return "filled"
          end try
        end if
      end repeat
      return "missing"
    `);
    if (fields !== "filled") {
      assert.ok(
        await clickAccessibilityElement({ roles: ["AXTextField"], any: true }),
        "The new request name field could not be focused.",
      );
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

  await runtime.setWindowRect(rect);
  log("STEP Open the tab context menu and start a rename");
  const tabBounds = await waitForStableBounds(
    "Desktop tab request 2",
    ["AXStaticText", "AXGroup"],
    "desktop tab position to settle after resizing",
  );
  assert.ok(tabBounds, "Request tab title should be accessible");
  const [tabX, tabY, tabWidth, tabHeight] = tabBounds.split(",").map(Number);
  await appleScript("set frontmost to true");
  await clickPointer(tabX + tabWidth / 2, tabY + tabHeight / 2, "right");
  await clickContextAction("tab-context-rename", "Rename tab");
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
  await appleScript("set frontmost to true");
  await clickPointer(renamedX + renamedWidth / 2, renamedY + renamedHeight / 2, "right");
  await waitForAccessibility(
    () => hasAccessibilityElement({ identifier: "tab-context-close", roles: ["AXButton"] }),
    "tab context menu",
  );
  await pressEscape();
  await waitForAccessibility(
    async () => !(await hasAccessibilityElement({ identifier: "tab-context-close", roles: ["AXButton"] })),
    "context menu to close",
  );

  const finalTabBounds = await findNamedElement("Desktop tab renamed", ["AXStaticText", "AXGroup"]);
  const [finalX, finalY, finalWidth, finalHeight] = finalTabBounds.split(",").map(Number);
  await appleScript("set frontmost to true");
  await clickPointer(finalX + finalWidth / 2, finalY + finalHeight / 2, "right");
  await clickContextAction("tab-context-close-all", "Close all tabs");
  await waitForAccessibility(
    async () => !(await hasNamedElement("New tab", ["AXButton"])),
    "all desktop tabs to close",
  );
  log("PASS Native desktop TabBar plus creation, Code visibility, rename, Escape dismissal, and close-all");
}
