import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { waitFor } from "../about-test/shared.mjs";
import { waitForAccessibility } from "../about-test/macos.mjs";
import { waitForWebDriverAppReady } from "../about-test/webdriver-interactions.mjs";

const exec = promisify(execFile);
const elementKey = "element-6066-11e4-a52e-4f735466cecf";
const menuActions = [
  "new-request",
  "paste-request",
  "close-request",
  "close-all-requests",
  "open-request",
  "save-request",
  "save-multiple-requests",
  "save-to-collection",
  "save-multiple-to-collection",
  "cookie-manager",
];
const shortcutActions = [
  "new-request",
  "paste-request",
  "close-request",
  "close-all-requests",
  "open-request",
  "save-request",
  "save-multiple-requests",
  "save-to-collection",
  "cookie-manager",
];
const nativeMenuIndexes = {
  "new-request": 0,
  "paste-request": 1,
  "close-request": 2,
  "close-all-requests": 3,
};
const shortcuts = {
  "new-request": "mod+n",
  "paste-request": "mod+shift+v",
  "close-request": "mod+w",
  "close-all-requests": "mod+alt+w",
  "open-request": "mod+o",
  "save-request": "mod+s",
  "save-multiple-requests": "mod+shift+s",
  "save-to-collection": "mod+alt+s",
  "cookie-manager": "mod+shift+f3",
};

function shortcutParts(binding, platform) {
  return binding.split("+").map(part => {
    if (part === "mod") return platform === "darwin" ? "Meta" : "Control";
    if (part === "alt") return "Alt";
    if (part === "shift") return "Shift";
    if (/^f\d+$/i.test(part)) return part.toUpperCase();
    return part;
  });
}

function createDOMAdapter(runtime) {
  const { page, command } = runtime;

  async function execute(fn, args = []) {
    if (page) return page.evaluate(fn, args[0]);
    return command("POST", "/execute/sync", {
      script: `return (${fn.toString()})(...arguments);`,
      args,
    });
  }

  async function click(selector) {
    if (page) {
      await page.locator(selector).click();
      return;
    }
    const [element] = await command("POST", "/elements", {
      using: "css selector",
      value: selector,
    });
    assert.ok(element, `Desktop element not found: ${selector}`);
    await command("POST", `/element/${element[elementKey]}/click`, {});
  }

  async function press(binding) {
    const parts = shortcutParts(binding, process.platform);
    if (page) {
      await page.keyboard.press(parts.join("+"));
      return;
    }
    const keyValues = {
      Control: "\uE009",
      Shift: "\uE008",
      Alt: "\uE00A",
      Meta: "\uE03D",
      F3: "\uE033",
    };
    const values = parts.map(part => keyValues[part] ?? part.toLowerCase());
    const actions = values.map(value => ({ type: "keyDown", value }))
      .concat([...values].reverse().map(value => ({ type: "keyUp", value })));
    await command("POST", "/actions", {
      actions: [{ type: "key", id: "requests-menu-shortcut", actions }],
    });
    await command("DELETE", "/actions");
  }

  async function refresh() {
    if (page) {
      await page.reload();
      await page.locator(".app-loading-backdrop").waitFor({ state: "hidden" });
      return;
    }
    await command("POST", "/refresh", {});
    await waitForWebDriverAppReady(command);
  }

  return {
    shortcutsVisible: true,
    async resetTabs() {
      await execute(() => localStorage.setItem(
        "carteiro_open_tabs",
        JSON.stringify({ tabs: [], activeTabId: "" }),
      ));
      await refresh();
      let state;
      try {
        await waitFor(async () => {
          state = await execute(() => ({
            tabCount: document.querySelectorAll(".tabs-shell .tab-item").length,
            storedTabs: JSON.parse(localStorage.getItem("carteiro_open_tabs") || "{}").tabs?.length,
          }));
          return state.tabCount === 0;
        }, "Requests menu scenario to start with no open tabs");
      } catch (error) {
        throw new Error(`${error.message} Last state: ${JSON.stringify(state)}`, { cause: error });
      }
    },
    async openHeader() {
      await execute(() => {
        const menu = document.querySelector("#requests-menu-trigger");
        if (!menu.classList.contains("active")) menu.click();
      });
      await waitFor(() => execute(() =>
        Boolean(document.querySelector(".app-menu-bar .dropdown-menu")),
      ), "Requests header menu to open");
    },
    async closeHeader() {
      await execute(() => {
        const menu = document.querySelector("#requests-menu-trigger");
        if (menu.classList.contains("active")) menu.click();
      });
    },
    async states() {
      return execute(ids => Object.fromEntries(ids.map(id => {
        const item = document.querySelector(`[data-menu-action="${id}"]`);
        return [id, {
          visible: Boolean(item && item.getClientRects().length &&
            getComputedStyle(item).visibility !== "hidden"),
          disabled: item?.disabled ?? false,
          shortcut: item?.querySelector(".menu-shortcut")?.textContent.trim() ?? "",
        }];
      })), [menuActions]);
    },
    async clickAction(id) {
      await this.openHeader();
      await waitFor(() => execute(action =>
        Boolean(document.querySelector(`[data-menu-action="${action}"]`)),
      [id]), `Requests menu action ${id} to be available`);
      await click(`[data-menu-action="${id}"]`);
    },
    async createRequest(name) {
      await waitFor(() => execute(() =>
        Boolean(document.querySelector(".create-request-dialog #create-request-name")),
      ), "new request modal");
      if (page) {
        await page.locator("#create-request-name").fill(name);
        await page.locator(".create-request-dialog .save-choice-primary").click();
      } else {
        const [input] = await command("POST", "/elements", {
          using: "css selector",
          value: "#create-request-name",
        });
        await command("POST", `/element/${input[elementKey]}/clear`, {});
        await command("POST", `/element/${input[elementKey]}/value`, { text: name });
        if (await execute(expected =>
          document.querySelector("#create-request-name")?.value === expected,
        [name]) === false) {
          await execute(value => {
            const field = document.querySelector("#create-request-name");
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")
              .set.call(field, value);
            field.dispatchEvent(new Event("input", { bubbles: true }));
          }, [name]);
        }
        await click(".create-request-dialog .save-choice-primary");
      }
      await this.waitForTitle(name);
    },
    async cancelPaste() {
      await waitFor(() => execute(() =>
        Boolean(document.querySelector(".paste-request-modal #paste-request-input")),
      ), "paste request modal");
      await click("#paste-request-cancel");
      await waitFor(() => execute(() =>
        !document.querySelector(".paste-request-modal"),
      ), "paste request modal to close");
    },
    async closeCookieManager() {
      await waitFor(() => execute(() =>
        Boolean(document.querySelector(".cookie-manager[role=dialog]")),
      ), "Cookie Manager dialog");
      await click("#cookie-manager-close");
      await waitFor(() => execute(() =>
        !document.querySelector(".cookie-manager[role=dialog]"),
      ), "Cookie Manager dialog to close");
    },
    async waitForTitles(titles) {
      let state;
      try {
        await waitFor(async () => {
          state = await execute(expected => ({
            actual: [...document.querySelectorAll(".tabs-shell .tab-title")]
              .map(element => element.textContent.trim()),
            createDialog: Boolean(document.querySelector(".create-request-dialog")),
          }), [titles]);
          return state.actual.length === titles.length &&
            titles.every(title => state.actual.includes(title));
        }, `request tabs ${titles.length ? titles.join(", ") : "to close"}`);
      } catch (error) {
        throw new Error(`${error.message} Last state: ${JSON.stringify(state)}`, { cause: error });
      }
    },
    async waitForTitle(title) {
      await waitFor(() => execute(expected =>
        [...document.querySelectorAll(".tabs-shell .tab-title")]
          .some(element => element.textContent.trim() === expected),
      [title]), `request tab ${title}`);
    },
    async installPickerStubs() {
      await execute(() => {
        window.__requestsMenuPickerCalls = [];
        const cancel = kind => async () => {
          window.__requestsMenuPickerCalls.push(kind);
          throw new DOMException("Cancelled by deterministic Requests menu scenario", "AbortError");
        };
        Object.defineProperty(window, "showOpenFilePicker", {
          configurable: true,
          value: cancel("open"),
        });
        Object.defineProperty(window, "showSaveFilePicker", {
          configurable: true,
          value: cancel("save"),
        });
        Object.defineProperty(window, "showDirectoryPicker", {
          configurable: true,
          value: cancel("save-multiple"),
        });
      });
    },
    async pickerCalls() {
      return execute(() => window.__requestsMenuPickerCalls ?? []);
    },
    async removePickerStubs() {
      await execute(() => {
        delete window.showOpenFilePicker;
        delete window.showSaveFilePicker;
        delete window.showDirectoryPicker;
        delete window.__requestsMenuPickerCalls;
      });
    },
    press,
  };
}

function createMacAdapter(runtime) {
  const { appleScript } = runtime;
  const quote = value => JSON.stringify(value);

  async function findById(id, roles = ["AXButton", "AXTextField", "AXTextArea"]) {
    const roleCondition = roles.map(role => `role of element is "${role}"`).join(" or ");
    return appleScript(`
      set uiElements to entire contents of front window
      repeat with element in uiElements
        if (${roleCondition}) then
          try
            if value of attribute "AXDOMIdentifier" of element is ${quote(id)} then
              set enabledValue to "true"
              try
                set enabledValue to enabled of element as text
              end try
              return "found" & (character id 31) & enabledValue
            end if
          end try
        end if
      end repeat
      return "missing"
    `);
  }

  async function clickId(id) {
    await waitForAccessibility(async () => {
      const result = await findById(id);
      if (result === "missing" || result.endsWith("\u001ffalse")) return false;
      await appleScript(`
        set uiElements to entire contents of front window
        repeat with element in uiElements
          try
            if value of attribute "AXDOMIdentifier" of element is ${quote(id)} then
              perform action "AXPress" of element
              return "clicked"
            end if
          end try
        end repeat
        return "missing"
      `);
      return true;
    }, `Requests menu control #${id} to be clickable`);
  }

  async function hasText(text) {
    return (await appleScript(`
      set uiElements to entire contents of front window
      repeat with element in uiElements
        if role of element is in {"AXStaticText", "AXButton", "AXGroup"} then
          try
            if (name of element as text) is ${quote(text)} then return "true"
          end try
        end if
      end repeat
      return "false"
    `)) === "true";
  }

  async function press(binding) {
    const parts = binding.split("+");
    const key = parts.pop();
    const keyCodes = {
      n: 45, v: 9, w: 13, o: 31, s: 1, f3: 99,
    };
    const modifiers = parts.map(part => ({
      mod: "command down",
      alt: "option down",
      shift: "shift down",
    })[part]);
    assert.ok(keyCodes[key] !== undefined, `Unsupported macOS Requests shortcut: ${binding}`);
    assert.ok(modifiers.every(Boolean), `Unsupported shortcut modifier: ${binding}`);
    await appleScript(`set frontmost to true
      key code ${keyCodes[key]}${modifiers.length ? ` using {${modifiers.join(", ")}}` : ""}`);
  }

  return {
    shortcutsVisible: false,
    async resetTabs() {
      await press("mod+alt+w");
      await waitForAccessibility(async () => !(await hasText("New tab")), "desktop app to have no request tabs");
    },
    async openHeader() {
      if (await findById("requests-menu-new-request") === "missing") {
        await clickId("requests-menu-trigger");
      }
      await waitForAccessibility(async () =>
        (await findById("requests-menu-new-request")) !== "missing",
      "Requests header menu to open");
    },
    async closeHeader() {
      if (await findById("requests-menu-new-request") !== "missing") {
        await clickId("requests-menu-trigger");
      }
    },
    async states() {
      const result = {};
      for (const id of menuActions) {
        const element = await findById(`requests-menu-${id}`);
        result[id] = {
          visible: element !== "missing",
          disabled: element !== "missing" && element.endsWith("\u001ffalse"),
          shortcut: "",
        };
      }
      return result;
    },
    async clickAction(id) {
      await this.openHeader();
      await clickId(`requests-menu-${id}`);
    },
    async clickNativeAction(id) {
      const index = nativeMenuIndexes[id];
      assert.notEqual(index, undefined, `No native Requests menu position for ${id}`);
      await appleScript(`
        set frontmost to true
        set requestsMenu to missing value
        repeat with entry in menu bar items of menu bar 1
          try
            if name of entry is in {"Requests", "Requisições", "Solicitudes", "Requêtes", "リクエスト", "请求"} then
              set requestsMenu to contents of entry
              exit repeat
            end if
          end try
        end repeat
        if requestsMenu is missing value then error "Native Requests menu was not found."
        click requestsMenu
        set actions to {}
        repeat with entry in menu items of menu 1 of requestsMenu
          try
            if role of entry is "AXMenuItem" then set end of actions to contents of entry
          end try
        end repeat
        if (count of actions) is not 11 then error "Native Requests menu action count changed."
        click item ${index + 1} of actions
      `);
    },
    async createRequest(name) {
      await waitForAccessibility(async () =>
        (await findById("create-request-name", ["AXTextField"])) !== "missing",
      "new request modal");
      await appleScript(`
        set uiElements to entire contents of front window
        repeat with element in uiElements
          try
            if value of attribute "AXDOMIdentifier" of element is "create-request-name" then
              set value of element to ${quote(name)}
              set focused of element to true
              key code 36
              return "created"
            end if
          end try
        end repeat
        error "New request name field was not found."
      `);
      await waitForAccessibility(() => hasText(name), `request tab ${name}`);
    },
    async cancelPaste() {
      await waitForAccessibility(async () =>
        (await findById("paste-request-input", ["AXTextArea"])) !== "missing",
      "paste request modal");
      await clickId("paste-request-cancel");
    },
    async closeCookieManager() {
      await waitForAccessibility(async () =>
        (await findById("cookie-manager-close")) !== "missing",
      "Cookie Manager dialog");
      await clickId("cookie-manager-close");
    },
    async waitForTitles(titles) {
      await waitForAccessibility(async () => {
        const actual = await Promise.all(titles.map(hasText));
        if (!actual.every(Boolean)) return false;
        return titles.length > 0 || !(await hasText("New tab"));
      }, `request tabs ${titles.length ? titles.join(", ") : "to close"}`);
    },
    press,
  };
}

async function windowsRequestsTarget(runtime) {
  const target = await runtime.command("POST", "/execute/async", {
    script: `
      const done = arguments[arguments.length - 1];
      window.__TAURI_INTERNALS__.invoke("get_process_id").then(
        pid => done({ pid, menuName: document.querySelector("#requests-menu-trigger").textContent.trim() }),
        error => done({ error: String(error) }));
    `,
    args: [],
  });
  if (target.error) throw new Error(`Cannot identify native Requests menu target: ${target.error}`);
  assert.ok(Number.isSafeInteger(target.pid) && target.pid > 0, "Invalid native application PID");
  assert.ok(target.menuName, "Requests menu label is missing");
  return target;
}

async function clickWindowsNativeAction(runtime, id, execute = exec) {
  assert.ok(Object.hasOwn(nativeMenuIndexes, id), `Unsupported native Requests action: ${id}`);
  const target = await windowsRequestsTarget(runtime);
  const script = fileURLToPath(new URL("./requests-menu-windows.ps1", import.meta.url));
  await execute("powershell.exe", [
    "-NoProfile",
    "-NonInteractive",
    "-ExecutionPolicy",
    "Bypass",
    "-File",
    script,
    "-ApplicationPid",
    String(target.pid),
    "-MenuName",
    target.menuName,
    "-ItemIndex",
    String(nativeMenuIndexes[id]),
  ], { timeout: 15_000 });
}

async function assertMenuState(adapter, tabCount, hasUnsavedRequest) {
  await adapter.openHeader();
  const states = await adapter.states();
  const expectedVisible = menuActions.filter(id =>
    id !== "save-to-collection" || hasUnsavedRequest,
  );
  assert.deepEqual(
    Object.keys(states).filter(id => states[id].visible).sort(),
    expectedVisible.sort(),
    `Unexpected Requests menu entries with ${tabCount} open tabs`,
  );
  assert.equal(states["close-request"].disabled, tabCount === 0);
  assert.equal(states["close-all-requests"].disabled, tabCount === 0);
  assert.equal(states["save-request"].disabled, tabCount === 0);
  assert.equal(states["save-multiple-requests"].disabled, tabCount === 0);
  assert.equal(states["save-multiple-to-collection"].disabled, !hasUnsavedRequest);
  if (adapter.shortcutsVisible) {
    for (const id of shortcutActions) {
      if (!states[id].visible) continue;
      assert.ok(states[id].shortcut && states[id].shortcut !== "—",
        `${id} should display its keyboard shortcut`);
    }
  }
}

export async function exerciseRequestsMenu(runtime, log = console.log) {
  const adapter = runtime.appleScript ? createMacAdapter(runtime) : createDOMAdapter(runtime);
  await adapter.resetTabs();

  const hasNativeMenu = !runtime.page &&
    (process.platform === "darwin" || process.platform === "win32");
  if (hasNativeMenu) {
    log("Requests menu: exercise native Tauri menu items");
    const nativeClick = process.platform === "darwin"
      ? id => adapter.clickNativeAction(id)
      : id => clickWindowsNativeAction(runtime, id);
    await nativeClick("new-request");
    await adapter.createRequest("Native Requests Menu");
    await nativeClick("paste-request");
    await adapter.cancelPaste();
    await nativeClick("close-request");
    await adapter.waitForTitles([]);
    await nativeClick("new-request");
    await adapter.createRequest("Native Requests Menu A");
    await nativeClick("new-request");
    await adapter.createRequest("Native Requests Menu B");
    await nativeClick("close-all-requests");
    await adapter.waitForTitles([]);
  } else {
    log("SKIP native Tauri menu clicks: unavailable in Web and Linux desktop");
  }

  log("Requests menu: verify header entries and tab-dependent states");
  await assertMenuState(adapter, 0, false);
  await adapter.closeHeader();
  await adapter.clickAction("new-request");
  await adapter.createRequest("Header Requests Menu A");
  await assertMenuState(adapter, 1, true);
  await adapter.clickAction("save-to-collection");
  await waitFor(async () => {
    await adapter.openHeader();
    const state = await adapter.states();
    return !state["save-to-collection"].visible &&
      state["save-multiple-to-collection"].disabled;
  }, "saved request to leave conditional collection actions unavailable");

  await adapter.closeHeader();
  await adapter.clickAction("new-request");
  await adapter.createRequest("Header Requests Menu B");
  await assertMenuState(adapter, 2, true);
  await adapter.clickAction("save-multiple-to-collection");
  await waitFor(async () => {
    await adapter.openHeader();
    const state = await adapter.states();
    return !state["save-to-collection"].visible &&
      state["save-multiple-to-collection"].disabled;
  }, "all eligible requests to be saved to the collection");

  await adapter.clickAction("paste-request");
  await adapter.cancelPaste();
  await adapter.clickAction("cookie-manager");
  await adapter.closeCookieManager();
  await adapter.clickAction("close-request");
  await adapter.waitForTitles(["Header Requests Menu A"]);
  await assertMenuState(adapter, 1, false);
  await adapter.clickAction("close-all-requests");
  await adapter.waitForTitles([]);

  if (runtime.page || process.platform !== "win32") {
    log("Requests menu: verify keyboard shortcuts and collection/tab conditions");
    await adapter.press(shortcuts["new-request"]);
    await adapter.createRequest("Shortcut Requests Menu A");
    await assertMenuState(adapter, 1, true);
    await adapter.closeHeader();

    if (runtime.page) {
      await adapter.installPickerStubs();
      await adapter.press(shortcuts["open-request"]);
      await waitFor(async () => (await adapter.pickerCalls()).includes("open"),
        "Open Request shortcut to request a file");
      await adapter.press(shortcuts["save-request"]);
      await waitFor(async () => (await adapter.pickerCalls()).includes("save"),
        "Save Request shortcut to request a file");
      await adapter.press(shortcuts["save-multiple-requests"]);
      await waitFor(async () => (await adapter.pickerCalls()).includes("save-multiple"),
        "Save Multiple Requests shortcut to request a folder");
    } else {
      log("SKIP native file-picker shortcut activation on desktop; entry states and shortcut labels are asserted");
    }

    await adapter.press(shortcuts["paste-request"]);
    await adapter.cancelPaste();
    await adapter.press(shortcuts["save-to-collection"]);
    await waitFor(async () => {
      await adapter.openHeader();
      return !(await adapter.states())["save-to-collection"].visible;
    }, "Save to Collection shortcut to save the active request");
    await adapter.closeHeader();
    await adapter.press(shortcuts["cookie-manager"]);
    await adapter.closeCookieManager();
    await adapter.press(shortcuts["close-request"]);
    await adapter.waitForTitles([]);

    await adapter.press(shortcuts["new-request"]);
    await adapter.createRequest("Shortcut Requests Menu B");
    await adapter.press(shortcuts["new-request"]);
    await adapter.createRequest("Shortcut Requests Menu C");
    await adapter.press(shortcuts["close-all-requests"]);
    await adapter.waitForTitles([]);

    if (runtime.page) await adapter.removePickerStubs();
  } else {
    log("SKIP native keyboard shortcut activation on Windows desktop; automated input cannot trigger Tauri accelerators, but shortcut labels are asserted");
  }
  log("PASS Requests menu: native/header actions, shortcut labels and supported activations, and all tab states");
}
