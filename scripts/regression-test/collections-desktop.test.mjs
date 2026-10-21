import assert from "node:assert/strict";
import { test } from "node:test";
import { createWeb } from "../about-test/about.test.mjs";
import { createWebDriverControls } from "./collections-desktop.mjs";

test("collection text clicks scroll and wait for an unobstructed native click target", async () => {
  const reference = "element-6066-11e4-a52e-4f735466cecf";
  const scrolls = [];
  const clicks = [];
  let hitChecks = 0;
  const target = {
    [reference]: "nested-folder",
    textContent: "Desktop nested folder",
    querySelectorAll: () => [],
    getClientRects: () => [{}],
    scrollIntoView: options => scrolls.push(options),
    getBoundingClientRect: () => ({ left: 20, top: 400, width: 200, height: 30 }),
    contains: node => node === label,
  };
  const label = {};
  const document = {
    querySelectorAll: () => [{ textContent: "Desktop nested folder Copy", querySelectorAll: () => [] }, target],
    elementFromPoint(x, y) {
      assert.deepEqual({ x, y }, { x: 120, y: 415 });
      return ++hitChecks === 1 ? {} : label;
    },
  };
  const ui = createWebDriverControls({
    async command(method, endpoint, body) {
      if (endpoint === "/execute/sync") {
        return new Function("document", "innerWidth", "innerHeight",
          `return function() { ${body.script} };`)(document, 1000, 768)(...body.args);
      }
      assert.equal(hitChecks, 2, "No native click should occur while the target is covered.");
      clicks.push({ method, endpoint, body });
    },
  }, () => {});

  await ui.menuButton("Desktop nested folder");
  assert.deepEqual(scrolls, Array(2).fill({ block: "center", inline: "nearest", behavior: "instant" }));
  assert.deepEqual(clicks, [{ method: "POST", endpoint: "/element/nested-folder/click", body: {} }]);
});

test("collection text clicks report a missing exact match without clicking", async () => {
  const ui = createWebDriverControls({
    async command(method, endpoint) {
      assert.equal(endpoint, "/execute/sync");
      return null;
    },
  }, () => {});
  await assert.rejects(ui.menuButton("Missing folder"), /Desktop text not found: Missing folder/);
});

test("request and folder menus escape sidebar stacking and remain clickable over the status bar", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  try {
    await page.setViewportSize({ width: 1213, height: 768 });
    await page.evaluate(async () => {
      const { createApp, h } = await import("/node_modules/.vite/deps/vue.js");
      const { default: WorkspaceItem } = await import("/src/components/workspaces/WorkspaceItem.vue");
      const { default: WorkspaceFolder } = await import("/src/components/workspaces/WorkspaceFolder.vue");
      const { useI18n } = await import("/src/i18n/index.ts");
      await useI18n().setLocale("en");
      const folder = { id: "destination", name: "Nested destination", parentId: null };
      const request = { id: "source", name: "Source request", folderId: null, method: "GET", url: "" };
      const workspace = { id: "fixture", name: "Fixture", folders: [folder], requests: [request], environments: [] };
      const host = document.createElement("div");
      host.className = "left-sidebar-container";
      host.id = "collection-stacking-test";
      host.style.cssText = "position: fixed; top: 80px; left: 0; width: 320px; height: 150px; display: block;";
      document.body.append(host);
      const state = { host, events: [] };
      state.app = createApp({ render: () => h("div", [
        h(WorkspaceItem, {
          request, workspace, isRoot: true,
          onMoveRequestToFolder: payload => state.events.push(payload),
        }),
        h(WorkspaceFolder, {
          folder, workspace, openRequestIds: [], canPasteRequest: true,
          onPasteRequest: folderId => state.events.push(folderId),
        }),
      ]) });
      state.app.mount(host);
      window.collectionStackingTest = state;
    });

    const menu = page.locator(".collection-context-menu");
    for (const [rowSelector, actionName] of [
      [".request-item", "Nested destination"],
      [".folder-header", "Paste request here"],
    ]) {
      const row = page.locator(`#collection-stacking-test ${rowSelector}`);
      async function openAt(y) {
        await row.evaluate((node, clientY) => node.dispatchEvent(new MouseEvent("contextmenu", {
          bubbles: true, cancelable: true, clientX: 40, clientY,
        })), y);
        if (rowSelector === ".request-item") {
          await menu.getByRole("button", { name: "Move to folder", exact: true }).click();
        }
      }
      await openAt(100);
      const action = menu.getByRole("button", { name: actionName, exact: true });
      const menuRect = await menu.boundingBox();
      const actionRect = await action.boundingBox();
      const statusRect = await page.locator(".app-status-bar").boundingBox();
      const overlapY = statusRect.y + statusRect.height / 2;
      const menuY = overlapY - (actionRect.y + actionRect.height / 2 - menuRect.y);
      await page.keyboard.press("Escape");
      await menu.waitFor({ state: "detached" });
      await openAt(menuY);
      assert.equal(await menu.evaluate(node => node.parentElement === document.body), true);
      await action.scrollIntoViewIfNeeded();
      assert.equal(await action.evaluate(node => {
        const rect = node.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return hit === node || node.contains(hit);
      }), true, `${actionName} must not be covered by the status bar`);
      const finalRect = await action.boundingBox();
      assert.ok(Math.abs(finalRect.y + finalRect.height / 2 - overlapY) < 1,
        "The click must actually overlap the status bar, not just be somewhere visible.");
      await action.click();
      await menu.waitFor({ state: "detached" });
    }
    assert.deepEqual(await page.evaluate(() => window.collectionStackingTest.events), [
      { requestId: "source", folderId: "destination" },
      "destination",
    ]);
  } finally {
    await page.evaluate(() => {
      window.collectionStackingTest?.app.unmount();
      window.collectionStackingTest?.host.remove();
      delete window.collectionStackingTest;
    });
    await runtime.dispose();
  }
});
