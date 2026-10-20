import assert from "node:assert/strict";
import { waitFor } from "../../../about-test/shared.mjs";
import { waitForWebDriverAppReady } from "../../../about-test/webdriver-interactions.mjs";

const elementKey = "element-6066-11e4-a52e-4f735466cecf";
const labels = {
  duplicateTab: ["Duplicate tab", "Duplicar aba", "Duplicar pestaña", "Dupliquer l’onglet", "タブを複製", "复制标签页"],
  closeAllTabs: ["Close all tabs", "Fechar todas as abas", "Cerrar todas las pestañas", "Fermer tous les onglets", "すべてのタブを閉じる", "关闭所有标签页"],
};

export async function exerciseWebDriverTabBar(runtime, log) {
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
