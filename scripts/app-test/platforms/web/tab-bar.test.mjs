import assert from "node:assert/strict";
import { test } from "node:test";
import { createWeb } from "../../../about-test/about.test.mjs";
import { waitFor } from "../../../about-test/shared.mjs";
import {
  getTabBadge,
  isRenameProtected,
} from "../../../../src/utils/app/tab-bar/tabPresentation.ts";

test("tab badges preserve protocol labels and specialized tab precedence", () => {
  const base = { method: "POST", protocol: "http" };
  for (const [protocol, label] of Object.entries({
    websocket: "WS", socketio: "SIO", graphql: "GQL",
    grpc: "GRPC", mqtt: "MQTT", eventstream: "SSE",
  })) {
    assert.deepEqual(getTabBadge({ ...base, protocol }), { kind: protocol, label });
    assert.deepEqual(getTabBadge({ ...base, protocol }, true), { kind: protocol, label });
  }
  for (const [extra, label, compactLabel] of [
    [{ documentation: { pageId: "intro" } }, "DOC", "DOC"],
    [{ isSettings: true }, "SET", "SET"],
    [{ environmentId: "env" }, "VARS", "VARS"],
    [{ gitDiff: {} }, "DIFF", "POST"],
    [{ gitHistory: {} }, "GIT", "POST"],
    [{ gitFileHistory: {} }, "GIT", "POST"],
    [{ markdownEditor: {} }, "MD", "POST"],
    [{ flowId: "flow" }, "FLOW", "POST"],
    [{}, "POST", "POST"],
  ]) {
    assert.equal(getTabBadge({ ...base, ...extra }).label, label);
    assert.equal(getTabBadge({ ...base, ...extra }, true).label, compactLabel);
  }
  assert.equal(getTabBadge({ ...base, documentation: {}, isSettings: true }).label, "DOC");
  assert.equal(getTabBadge({ ...base, protocol: "graphql", flowId: "flow" }).label, "GQL");
});

test("documentation and Git views retain rename protection", () => {
  for (const field of ["documentation", "gitDiff", "gitHistory", "gitFileHistory"]) {
    assert.equal(isRenameProtected({ [field]: {} }), true);
  }
  for (const tab of [{}, { environmentId: "env" }, { isSettings: true }, { flowId: "flow" }]) {
    assert.equal(isRenameProtected(tab), false);
  }
});

test("tab actions have configurable default keyboard shortcuts", async () => {
  globalThis.localStorage = { getItem: () => null };
  try {
    const { shortcutDefinitions } = await import("../../../../src/utils/settings/shortcuts.ts");
    for (const id of [
      "rename-tab", "duplicate-tab", "close-request", "close-all-requests",
      "new-flow", "import-flow",
    ]) {
      const shortcut = shortcutDefinitions.find(definition => definition.id === id);
      assert.ok(shortcut, `${id} should be available in keyboard shortcut settings`);
      assert.ok(shortcut.defaultBinding, `${id} should have a default keyboard shortcut`);
    }
    assert.equal(
      shortcutDefinitions.find(definition => definition.id === "import-environment")?.defaultBinding,
      "mod+alt+shift+m",
      "Import Environment must not use the browser inspector shortcut",
    );
  } finally {
    delete globalThis.localStorage;
  }
});

test("tab bar preserves editing, menus, events, scrolling, dragging and progress", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    const requestMenu = page.getByRole("button", { name: "Requests", exact: true });
    await requestMenu.click();
    await page.locator(".app-header .app-menu .dropdown-item")
      .filter({ hasText: "New Request" }).first().click();
    const createDialog = page.locator(".create-request-dialog[role=dialog]");
    await createDialog.waitFor({ state: "visible" });
    await createDialog.locator(".modal-input").fill("Tab bar test request");
    await createDialog.getByRole("button", { name: "Create", exact: true }).click();
    const appTab = page.locator(".tabs-shell .tab-item");
    await appTab.waitFor();
    assert.equal(await appTab.locator(".tab-title").innerText(), "Tab bar test request");
    const appAddButton = page.locator(".tabs-shell .add-tab-btn");
    await appAddButton.click();
    await createDialog.waitFor({ state: "visible" });
    assert.equal(await createDialog.getByRole("heading", { name: "New Request" }).count(), 1);
    await createDialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await createDialog.waitFor({ state: "detached" });
    const appTabTitle = page.locator(".tabs-shell .tab-item .tab-title");
    await appTabTitle.click({ button: "right" });
    const appContextMenu = page.locator(".tabs-shell .tab-context-menu");
    await appContextMenu.waitFor();
    const pickerCalls = [];
    await page.evaluate(() => {
      window.tabBarSavePickerCalls = [];
      Object.defineProperty(window, "showSaveFilePicker", {
        configurable: true,
        value: async options => {
          window.tabBarSavePickerCalls.push(options);
          throw new DOMException("Cancelled in TabBar test", "AbortError");
        },
      });
    });
    await appContextMenu.getByRole("button", { name: "Save .creq", exact: true }).click();
    await waitFor(
      () => page.evaluate(() => window.tabBarSavePickerCalls.length === 1),
      "request save picker",
    );
    const pickerOptions = await page.evaluate(() => window.tabBarSavePickerCalls[0]);
    assert.match(pickerOptions.suggestedName, /\.creq$/i);
    assert.deepEqual(pickerOptions.types[0].accept["application/octet-stream"], [".creq"]);
    await page.evaluate(() => { delete window.showSaveFilePicker; });
    const appTabItem = page.locator(".tabs-shell .tab-item").first();
    await appTabItem.click({ button: "right" });
    await page.locator(".tabs-shell .tab-context-menu")
      .getByRole("button", { name: "Duplicate tab", exact: false }).click();
    await waitFor(
      () => page.locator(".tabs-shell .tab-item").count().then(count => count === 2),
      "request tab duplicate",
    );
    const duplicatedAppTitle = page.locator(".tabs-shell .tab-item.active .tab-title");
    const shortcutModifier = process.platform === "darwin" ? "Meta" : "Control";
    await page.keyboard.press(`${shortcutModifier}+Alt+R`);
    const actualRenameInput = page.locator(".tabs-shell .tab-title-input");
    await actualRenameInput.waitFor();
    const originalRenameValue = await actualRenameInput.inputValue();
    assert.deepEqual(
      await actualRenameInput.evaluate(el => [el.selectionStart, el.selectionEnd, el.value.length]),
      [0, originalRenameValue.length, originalRenameValue.length],
    );
    await actualRenameInput.fill("Keyboard Renamed tab");
    await actualRenameInput.press("Enter");
    await waitFor(
      () => duplicatedAppTitle.innerText().then(name => name === "Keyboard Renamed tab"),
      "keyboard shortcut tab rename",
    );
    await page.keyboard.press(`${shortcutModifier}+Alt+Shift+D`);
    await waitFor(
      () => page.locator(".tabs-shell .tab-item").count().then(count => count === 3),
      "keyboard shortcut tab duplicate",
    );
    const keyboardDuplicateTitle = page.locator(".tabs-shell .tab-item.active .tab-title");
    assert.match(await keyboardDuplicateTitle.innerText(), /Keyboard Renamed tab \(Copy\)$/);
    await duplicatedAppTitle.click({ button: "right" });
    await page.locator(".tabs-shell .tab-context-menu")
      .getByRole("button", { name: "Close all tabs", exact: false }).click();
    await waitFor(
      () => page.locator(".empty-state-container").isVisible(),
      "empty application panel after closing all tabs",
    );
    await page.evaluate(() => {
      const tabs = Array.from({ length: 100 }, (_, index) => ({
        id: `app-cap-${index}`,
        name: `Application Request ${index}`,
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
    await page.reload();
    const appTabBar = page.locator(".tabs-shell");
    await appTabBar.waitFor();
    await waitFor(
      () => appTabBar.locator(".tab-item").count().then(count => count === 100),
      "application rendering the 100-tab limit",
    );
    const appScrollArea = appTabBar.locator(".tabs-scroll-area");
    assert.equal(await appTabBar.locator(".add-tab-btn").isVisible(), true);
    assert.equal(await appTabBar.locator(".code-export-btn").isVisible(), true);
    assert.equal(await appTabBar.getByRole("button", { name: "Scroll tabs right" }).isVisible(), true);
    const appOverflow = await page.evaluate(() => ({
      documentX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      documentY: document.documentElement.scrollHeight > document.documentElement.clientHeight,
      shellY: getComputedStyle(document.querySelector(".tabs-shell")).overflowY,
      tabAreaY: getComputedStyle(document.querySelector(".tabs-scroll-area")).overflowY,
    }));
    assert.equal(appOverflow.documentX, false);
    assert.equal(appOverflow.documentY, false);
    assert.equal(appOverflow.shellY, "hidden");
    assert.equal(appOverflow.tabAreaY, "hidden");
    await appTabBar.getByRole("button", { name: "Scroll tabs right" }).click();
    await waitFor(() => appScrollArea.evaluate(el => el.scrollLeft > 0), "application scroll right");
    assert.equal(await appTabBar.getByRole("button", { name: "Scroll tabs left" }).isVisible(), true);
    await appScrollArea.hover();
    await page.mouse.wheel(0, 600);
    await waitFor(() => appScrollArea.evaluate(el => el.scrollLeft > 100), "application mouse-wheel tab scrolling");
    await appTabBar.locator('.tab-item[data-tab-id="app-cap-99"]').click();
    await waitFor(
      () => appTabBar.locator('.tab-item[data-tab-id="app-cap-99"]').evaluate(el => el.classList.contains("active")),
      "application selecting an initially unreachable tab",
    );
    await appTabBar.locator(".add-tab-btn").click();
    await page.locator(".create-request-dialog[role=dialog]").waitFor({ state: "visible" });
    await page.locator(".create-request-dialog").getByRole("button", { name: "Cancel", exact: true }).click();
    await page.locator(".create-request-dialog").waitFor({ state: "detached" });
    await appTabBar.locator(".code-export-btn").click();
    await waitFor(
      () => appTabBar.locator(".code-export-btn").evaluate(el => el.classList.contains("active")),
      "application code export control",
    );

    await page.evaluate(async () => {
      const { createApp, reactive, h } = await import("/node_modules/.vite/deps/vue.js");
      const { default: TabBar } = await import("/src/components/app/TabBar.vue");
      const state = reactive({
        tabs: ["First", "Second", "Third"].map((name, index) => ({
          id: `tab-${index}`, name, method: "GET", protocol: "http",
          progress: 0, progressState: "idle",
        })),
        activeTabId: "tab-0",
        isSidebarOpen: false,
      });
      const events = [];
      const handlers = Object.fromEntries([
        "select", "close", "close-other-tabs", "close-tabs-left", "close-tabs-right",
        "close-all-tabs", "move-tab", "reorder-tabs", "save-tab", "save-to-collection",
        "duplicate-tab", "add", "toggle-sidebar", "rename",
      ].map(name => [`on${name[0].toUpperCase()}${name.slice(1)}`, (...args) => {
        events.push([name, ...args.map(value => value instanceof Event ? value.type : value)]);
        if (name === "select") state.activeTabId = args[0];
        if (name === "rename") state.tabs.find(tab => tab.id === args[0].id).name = args[0].name;
        if (name === "reorder-tabs") state.tabs = args[0].map(id => state.tabs.find(tab => tab.id === id));
        if (name === "duplicate-tab") {
          const index = state.tabs.findIndex(tab => tab.id === args[0]);
          const original = state.tabs[index];
          state.tabs.splice(index + 1, 0, { ...original, id: `${original.id}-copy`, name: `${original.name} (Copy)` });
          state.activeTabId = `${original.id}-copy`;
        }
        if (name === "close") {
          state.tabs = state.tabs.filter(tab => tab.id !== args[0]);
          if (state.activeTabId === args[0]) state.activeTabId = state.tabs[0]?.id ?? "";
        }
        if (name === "close-other-tabs") {
          state.tabs = state.tabs.filter(tab => tab.id === args[0]);
          state.activeTabId = args[0];
        }
        if (name === "close-tabs-left" || name === "close-tabs-right") {
          const index = state.tabs.findIndex(tab => tab.id === args[0]);
          state.tabs = state.tabs.filter((_, tabIndex) =>
            name === "close-tabs-left" ? tabIndex >= index : tabIndex <= index,
          );
        }
        if (name === "close-all-tabs") {
          state.tabs = [];
          state.activeTabId = "";
        }
        if (name === "move-tab") {
          const [id, targetId, position] = args;
          const next = [...state.tabs];
          const [moved] = next.splice(next.findIndex(tab => tab.id === id), 1);
          const targetIndex = next.findIndex(tab => tab.id === targetId);
          next.splice(targetIndex + (position === "after" ? 1 : 0), 0, moved);
          state.tabs = next;
        }
      }]));
      const host = document.createElement("div");
      host.id = "tab-bar-test";
      host.style.cssText = "position:fixed;top:180px;left:0;width:100%;z-index:2000000";
      document.body.append(host);
      const app = createApp({
        render: () => h(TabBar, { ...state, getTabLabel: tab => tab.name, ...handlers }),
      });
      app.mount(host);
      window.tabBarTest = { state, events, app };
    });
    const bar = page.locator("#tab-bar-test");
    const tab = id => bar.locator(`.tab-item[data-tab-id="${id}"]`);
    const menu = bar.locator(".tab-context-menu");
    const lastEvent = () => page.evaluate(() => window.tabBarTest.events.at(-1));
    const resetTabs = () => page.evaluate(() => {
      const state = window.tabBarTest.state;
      state.tabs = ["First", "Second", "Third"].map((name, index) => ({
        id: `tab-${index}`, name, method: "GET", protocol: "http",
        progress: 0, progressState: "idle",
      }));
      state.activeTabId = "tab-0";
    });
    const openMenu = async id => {
      await tab(id).click({ button: "right" });
      await menu.waitFor();
    };
    assert.equal(await bar.locator(".tab-item").count(), 3);
    assert.equal(await tab("tab-0").evaluate(el => getComputedStyle(el).display), "flex");
    await tab("tab-1").click();
    assert.deepEqual(await lastEvent(), ["select", "tab-1"]);
    await tab("tab-1").locator(".tab-title").dblclick();
    const input = bar.locator(".tab-title-input");
    await input.waitFor();
    await waitFor(() => input.evaluate(el => el === document.activeElement), "rename input focus");
    assert.deepEqual(
      await input.evaluate(el => [el.selectionStart, el.selectionEnd, el.value.length]),
      [0, "Second".length, "Second".length],
      "double-click should focus the rename field and select its full value",
    );
    await input.fill("  Renamed  ");
    await input.press("Enter");
    await input.waitFor({ state: "detached" });
    assert.deepEqual(await lastEvent(), ["rename", { id: "tab-1", name: "Renamed" }]);
    await openMenu("tab-1");
    await menu.getByRole("button", { name: "Rename tab", exact: false }).click();
    await waitFor(
      () => input.evaluate(el => el === document.activeElement && el.selectionStart === 0 && el.selectionEnd === el.value.length),
      "context-menu rename input focus and selection",
    );
    await input.fill("Cancelled");
    await input.press("Escape");
    assert.equal(await tab("tab-1").locator(".tab-title").innerText(), "Renamed");
    await tab("tab-1").locator(".tab-title").dblclick();
    await input.fill("Blur rename");
    await page.mouse.click(1100, 420);
    await input.waitFor({ state: "detached" });
    assert.deepEqual(await lastEvent(), ["rename", { id: "tab-1", name: "Blur rename" }]);
    const renameCount = await page.evaluate(() =>
      window.tabBarTest.events.filter(event => event[0] === "rename").length,
    );
    await tab("tab-1").locator(".tab-title").dblclick();
    await input.fill("   ");
    await input.press("Enter");
    assert.equal(await page.evaluate(() =>
      window.tabBarTest.events.filter(event => event[0] === "rename").length,
    ), renameCount);

    for (const [label, event] of [
      ["Save .creq", "save-tab"], ["Save to Collection", "save-to-collection"],
      ["Duplicate tab", "duplicate-tab"], ["Close other tabs", "close-other-tabs"],
      ["Close tabs to left", "close-tabs-left"], ["Close tabs to right", "close-tabs-right"],
      ["Close tab", "close"], ["Close all tabs", "close-all-tabs"],
    ]) {
      await resetTabs();
      await openMenu("tab-1");
      const accessibleName = label === "Close tab" ? /^Close tab(?:\s|$)/ : label;
      await menu.getByRole("button", { name: accessibleName, exact: false }).click();
      await menu.waitFor({ state: "detached" });
      const expected = event === "close-all-tabs" ? [event] : [event, "tab-1"];
      if (event === "close") expected.push("context-menu-close");
      assert.deepEqual(await lastEvent(), expected);
      const remaining = await page.evaluate(() =>
        window.tabBarTest.state.tabs.map(tab => tab.id),
      );
      if (event === "duplicate-tab") assert.deepEqual(remaining, ["tab-0", "tab-1", "tab-1-copy", "tab-2"]);
      if (event === "close-other-tabs") assert.deepEqual(remaining, ["tab-1"]);
      if (event === "close-tabs-left") assert.deepEqual(remaining, ["tab-1", "tab-2"]);
      if (event === "close-tabs-right") assert.deepEqual(remaining, ["tab-0", "tab-1"]);
      if (event === "close") assert.deepEqual(remaining, ["tab-0", "tab-2"]);
      if (event === "close-all-tabs") {
        assert.deepEqual(remaining, []);
        assert.equal(await bar.locator(".tab-item").count(), 0, "close all should show the no-tabs panel");
      }
    }
    for (const position of ["before", "after"]) {
      await resetTabs();
      await openMenu("tab-1");
      await menu.getByRole("button", { name: "Move tab", exact: true }).click();
      await menu.getByRole("button", { name: "Before", exact: true }).click();
      if (position === "after") {
        await menu.getByRole("button", { name: "After", exact: true }).click();
      }
      assert.equal(await menu.locator(".context-menu-submenu--nested").count(), 1);
      const targets = menu.locator(".context-menu-submenu--nested button");
      assert.equal(await targets.count(), 2, "each move submenu should list every other tab");
      await targets.nth(position === "before" ? 0 : 1).click();
      assert.deepEqual(await lastEvent(), [
        "move-tab", "tab-1", position === "before" ? "tab-0" : "tab-2", position,
      ]);
      const movedOrder = await page.evaluate(() =>
        window.tabBarTest.state.tabs.map(tab => tab.id),
      );
      assert.deepEqual(
        movedOrder,
        position === "before" ? ["tab-1", "tab-0", "tab-2"] : ["tab-0", "tab-2", "tab-1"],
      );
    }
    await resetTabs();
    await openMenu("tab-0");
    assert.equal(await menu.getByRole("button", { name: "Close tabs to left", exact: true }).count(), 0);
    await page.mouse.click(1100, 420);
    await menu.waitFor({ state: "detached" });
    await openMenu("tab-1");
    await page.keyboard.press("Escape");
    await menu.waitFor({ state: "detached" });
    await openMenu("tab-1");
    await page.mouse.click(1100, 420);
    await menu.waitFor({ state: "detached" });
    await page.evaluate(() => {
      const title = document.querySelector("#tab-bar-test .tab-item[data-tab-id='tab-1'] .tab-title");
      const selection = window.getSelection();
      selection.removeAllRanges();
    });
    await tab("tab-1").click({ button: "right" });
    await menu.waitFor();
    assert.equal(await page.evaluate(() => window.getSelection().toString()), "", "right-click must not select tab-title text");
    await page.mouse.click(1100, 420);
    await menu.waitFor({ state: "detached" });

    await page.evaluate(() => {
      const state = window.tabBarTest.state;
      state.tabs = [
        { id: "settings", name: "Settings", isSettings: true, method: "GET" },
        { id: "tab-1", name: "Request", method: "GET" },
      ];
      state.activeTabId = "settings";
    });
    await openMenu("settings");
    assert.equal(await menu.getByRole("button", { name: "Rename tab", exact: false }).count(), 0);
    await page.mouse.click(1100, 420);
    await menu.waitFor({ state: "detached" });
    await resetTabs();

    await bar.locator(".add-tab-btn").click();
    assert.deepEqual(await lastEvent(), ["add"]);
    await bar.locator(".code-export-btn").click();
    assert.deepEqual(await lastEvent(), ["toggle-sidebar"]);
    await tab("tab-2").locator(".tab-close-btn").click();
    assert.deepEqual(await lastEvent(), ["close", "tab-2", "click"]);

    await page.evaluate(() => {
      const state = window.tabBarTest.state;
      Object.assign(state.tabs[1], { progress: 65, progressState: "loading" });
      state.activeTabId = "tab-1";
    });
    await waitFor(() => bar.locator(".tabs-progress").evaluate(el => el.classList.contains("loading") && el.style.visibility === "visible"), "progress visibility");
    assert.equal(await bar.locator(".tabs-progress__bar").evaluate(el => el.style.width), "65%");
    await page.evaluate(() => { window.tabBarTest.state.tabs[1].documentation = { pageId: "intro" }; });
    await waitFor(async () => await tab("tab-1").locator(".tab-method-badge").innerText() === "DOC", "DOC badge");
    assert.equal(await bar.locator(".code-export-btn").count(), 0);
    await tab("tab-1").locator(".tab-title").dblclick();
    assert.equal(await input.count(), 0);
    await openMenu("tab-1");
    for (const name of ["Rename tab", "Save .creq", "Save to Collection", "Duplicate tab"]) {
      assert.equal(await menu.getByRole("button", { name, exact: false }).count(), 0);
    }
    await page.mouse.click(1100, 420);
    await resetTabs();

    const first = await tab("tab-0").boundingBox();
    const third = await tab("tab-2").boundingBox();
    await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
    await page.mouse.down();
    await page.mouse.move(first.x + first.width / 2 + 10, first.y + first.height / 2, { steps: 4 });
    await waitFor(() => page.evaluate(() => document.body.classList.contains("tabs-dragging")), "drag start");
    assert.equal(await page.locator("body > .tab-item").evaluate(el => getComputedStyle(el).display), "flex");
    await page.mouse.move(third.x + third.width - 8, third.y + third.height / 2, { steps: 20 });
    await waitFor(async () => await bar.locator(".tabs-list > .tab-item").first().getAttribute("data-tab-id") !== "tab-0", "drag sorting");
    await page.mouse.up();
    await waitFor(async () => (await lastEvent())?.[0] === "reorder-tabs", "reorder event");
    assert.equal(await page.evaluate(() => document.body.classList.contains("tabs-dragging")), false);
    const order = await bar.locator(".tab-item").evaluateAll(items => items.map(item => item.dataset.tabId));
    assert.deepEqual((await lastEvent())[1], order);
    assert.notDeepEqual(order, ["tab-0", "tab-1", "tab-2"]);

    await page.setViewportSize({ width: 640, height: 850 });
    await page.evaluate(() => {
      const state = window.tabBarTest.state;
      state.tabs = Array.from({ length: 15 }, (_, index) => ({
        id: `scroll-${index}`, name: `Request ${index}`, method: "POST", progress: 0, progressState: "idle",
      }));
      state.activeTabId = "scroll-0";
    });
    const area = bar.locator(".tabs-scroll-area");
    await bar.getByRole("button", { name: "Scroll tabs right" }).click();
    await waitFor(() => area.evaluate(el => el.scrollLeft > 20), "right scroll");
    await bar.getByRole("button", { name: "Scroll tabs left" }).click();
    await waitFor(() => area.evaluate(el => el.scrollLeft < 3), "left scroll");
    await area.hover();
    await page.mouse.wheel(0, 180);
    await waitFor(() => area.evaluate(el => el.scrollLeft > 100), "wheel scroll");
    await page.mouse.wheel(0, -180);
    await waitFor(() => area.evaluate(el => el.scrollLeft < 10), "reverse wheel scroll");
    await page.evaluate(() => { window.tabBarTest.state.activeTabId = "scroll-14"; });
    await waitFor(async () => {
      const bounds = await tab("scroll-14").boundingBox();
      const container = await area.boundingBox();
      return bounds.x >= container.x && bounds.x + bounds.width <= container.x + container.width + 1;
    }, "active tab scroll into view");

    await page.evaluate(() => {
      const state = window.tabBarTest.state;
      state.tabs = Array.from({ length: 100 }, (_, index) => ({
        id: `scroll-${index}`, name: `Request ${index}`, method: "POST", progress: 0, progressState: "idle",
      }));
      state.activeTabId = "scroll-0";
    });
    await area.evaluate(el => {
      el.scrollTo({ left: 0, behavior: "instant" });
      el.dispatchEvent(new Event("scroll"));
    });
    assert.equal(await bar.locator(".tab-item").count(), 100, "the tab bar should handle up to the 100-tab test limit");
    assert.equal(await bar.getByRole("button", { name: "Scroll tabs right" }).isVisible(), true);
    await waitFor(
      async () => (await area.evaluate(el => el.scrollLeft < 3)) &&
        await bar.getByRole("button", { name: "Scroll tabs left" }).count().then(count => count === 0),
      "left scroll control to hide at the left edge",
    );
    assert.equal(await bar.locator(".add-tab-btn").isVisible(), true, "the add control must remain available at the 100-tab limit");
    assert.equal(await bar.locator(".code-export-btn").isVisible(), true);
    await area.evaluate(el => {
      const shell = el.closest(".tabs-shell");
      const list = el.querySelector(".tabs-list");
      return {
        shellOverflowY: getComputedStyle(shell).overflowY,
        areaOverflowY: getComputedStyle(el).overflowY,
        listOverflowY: getComputedStyle(list).overflowY,
        documentOverflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        documentOverflowY: document.documentElement.scrollHeight > document.documentElement.clientHeight,
      };
    }).then(metrics => {
      assert.equal(metrics.shellOverflowY, "hidden");
      assert.equal(metrics.areaOverflowY, "hidden");
      assert.equal(metrics.listOverflowY, "hidden");
      assert.equal(metrics.documentOverflowX, false, "tab overflow must not create document-level horizontal scrolling");
      assert.equal(metrics.documentOverflowY, false, "tab overflow must not create document-level vertical scrolling");
    });
    await bar.getByRole("button", { name: "Scroll tabs right" }).click();
    await waitFor(() => area.evaluate(el => el.scrollLeft > 20), "right scroll");
    assert.equal(await bar.getByRole("button", { name: "Scroll tabs left" }).isVisible(), true);
    await bar.getByRole("button", { name: "Scroll tabs left" }).click();
    await waitFor(() => area.evaluate(el => el.scrollLeft < 3), "left scroll");
    await area.hover();
    await page.mouse.wheel(0, 180);
    await waitFor(() => area.evaluate(el => el.scrollLeft > 100), "wheel scroll");
    await page.mouse.wheel(0, -180);
    await waitFor(() => area.evaluate(el => el.scrollLeft < 10), "reverse wheel scroll");
    await page.mouse.wheel(0, 50_000);
    await waitFor(() => area.evaluate(el => el.scrollLeft > 10_000), "mouse wheel reaches tabs beyond the viewport");
    await waitFor(() => bar.getByRole("button", { name: "Scroll tabs left" }).isVisible(), "left scroll control after moving right");
    await waitFor(() => bar.getByRole("button", { name: "Scroll tabs right" }).count().then(count => count === 0),
      "right scroll control to hide at the right edge");
    assert.equal(await tab("scroll-0").evaluate(el => el.classList.contains("active")), true,
      "manual scrolling must not change the active tab");
    assert.equal(await tab("scroll-0").evaluate(el => {
      const area = el.closest(".tabs-scroll-area");
      return el.getBoundingClientRect().right <= area.getBoundingClientRect().left;
    }), true, "changing scroll controls must not bring the active tab back into view");
    await tab("scroll-99").click();
    assert.deepEqual(await lastEvent(), ["select", "scroll-99"]);
    assert.equal(await tab("scroll-99").evaluate(el => el.classList.contains("active")), true);
    await waitFor(async () => {
      const bounds = await tab("scroll-99").boundingBox();
      const container = await area.boundingBox();
      return bounds.x >= container.x &&
        bounds.x + bounds.width <= container.x + container.width + 1;
    }, "selected final tab fully visible");
    const lastTabAfterSelect = await tab("scroll-99").boundingBox();
    await page.mouse.move(lastTabAfterSelect.x + lastTabAfterSelect.width / 2, lastTabAfterSelect.y + lastTabAfterSelect.height / 2);
    await page.mouse.down();
    await page.mouse.move(lastTabAfterSelect.x + lastTabAfterSelect.width / 2 - 12, lastTabAfterSelect.y + lastTabAfterSelect.height / 2, { steps: 4 });
    await waitFor(() => page.evaluate(() => document.body.classList.contains("tabs-dragging")), "drag before unmount");
    await page.evaluate(() => window.tabBarTest.app.unmount());
    await page.mouse.up();
    assert.equal(await page.evaluate(() => document.body.classList.contains("tabs-dragging")), false);
    assert.equal(await bar.locator(".tabs-shell").count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await runtime.dispose();
  }
});
