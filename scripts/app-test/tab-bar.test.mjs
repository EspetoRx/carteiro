import assert from "node:assert/strict";
import { test } from "node:test";
import { createWeb } from "../about-test/about.test.mjs";
import { waitFor } from "../about-test/shared.mjs";
import {
  getTabBadge,
  isRenameProtected,
} from "../src/utils/app/tab-bar/tabPresentation.ts";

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

test("tab bar preserves editing, menus, events, scrolling, dragging and progress", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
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
    await input.fill("  Renamed  ");
    await input.press("Enter");
    await input.waitFor({ state: "detached" });
    assert.deepEqual(await lastEvent(), ["rename", { id: "tab-1", name: "Renamed" }]);
    await openMenu("tab-1");
    await menu.getByRole("button", { name: "Rename tab", exact: true }).click();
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
      ["Save JSON", "save-tab"], ["Save to Collection", "save-to-collection"],
      ["Duplicate tab", "duplicate-tab"], ["Close other tabs", "close-other-tabs"],
      ["Close tabs to left", "close-tabs-left"], ["Close tabs to right", "close-tabs-right"],
      ["Close tab", "close"], ["Close all tabs", "close-all-tabs"],
    ]) {
      await openMenu("tab-1");
      await menu.getByRole("button", { name: label, exact: true }).click();
      await menu.waitFor({ state: "detached" });
      const expected = event === "close-all-tabs" ? [event] : [event, "tab-1"];
      if (event === "close") expected.push("context-menu-close");
      assert.deepEqual(await lastEvent(), expected);
    }
    for (const position of ["before", "after"]) {
      await openMenu("tab-1");
      await menu.getByRole("button", { name: "Move tab", exact: true }).click();
      await menu.getByRole("button", { name: "Before", exact: true }).click();
      if (position === "after") {
        await menu.getByRole("button", { name: "After", exact: true }).click();
      }
      assert.equal(await menu.locator(".context-menu-submenu--nested").count(), 1);
      await menu.locator(".context-menu-submenu--nested button").first().click();
      assert.deepEqual(await lastEvent(), ["move-tab", "tab-1", "tab-0", position]);
    }
    await openMenu("tab-0");
    assert.equal(await menu.getByRole("button", { name: "Close tabs to left", exact: true }).count(), 0);
    await page.mouse.click(1100, 420);
    await menu.waitFor({ state: "detached" });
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
    for (const name of ["Rename tab", "Save JSON", "Save to Collection", "Duplicate tab"]) {
      assert.equal(await menu.getByRole("button", { name, exact: true }).count(), 0);
    }
    await page.mouse.click(1100, 420);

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
    await page.evaluate(() => { window.tabBarTest.state.activeTabId = "scroll-14"; });
    await waitFor(async () => {
      const bounds = await tab("scroll-14").boundingBox();
      const container = await area.boundingBox();
      return bounds.x >= container.x && bounds.x + bounds.width <= container.x + container.width + 1;
    }, "active tab scroll into view");
    const lastTab = await tab("scroll-14").boundingBox();
    await page.mouse.move(lastTab.x + lastTab.width / 2, lastTab.y + lastTab.height / 2);
    await page.mouse.down();
    await page.mouse.move(lastTab.x + lastTab.width / 2 - 12, lastTab.y + lastTab.height / 2, { steps: 4 });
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
