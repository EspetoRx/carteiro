import assert from "node:assert/strict";
import { test } from "node:test";
import { createWeb } from "../../about-test/about.test.mjs";
import { exerciseWorkspaces, createWorkspaceAdapter } from "../scenario.mjs";

test("Workspace AppHeader, shortcuts, CRUD, No Workspace and responsive labels", async () => {
  const runtime = await createWeb();
  let drawIndex = 0;
  try {
    await exerciseWorkspaces(createWorkspaceAdapter(runtime), { "delete-how-many-workspaces": 2 },
      console.log, size => drawIndex++ % size);
  } finally {
    await runtime.dispose();
  }
});

test("No Workspace hides the first workspace's collection and flows", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  try {
    await page.evaluate(async () => {
      const { createApp, h, ref, nextTick } = await import("/node_modules/.vite/deps/vue.js");
      const { default: WorkspacesPanel } = await import("/src/components/workspaces/WorkspacesPanel.vue");
      const { default: FlowsPanel } = await import("/src/components/flows/FlowsPanel.vue");
      const workspaces = [{
        id: "first", name: "Default", requests: [], folders: [], environments: [], activeEnvId: null,
        flows: [{ id: "first-flow", name: "First workspace private flow", steps: [], globalDelayMs: 0, createdAt: 1, updatedAt: 1 }],
      }];
      const state = { active: ref("first"), nextTick, host: document.createElement("div") };
      state.host.id = "workspace-empty-test";
      document.body.append(state.host);
      state.app = createApp({ setup: () => () => h("div", [
        h(WorkspacesPanel, { workspaces, activeWorkspaceId: state.active.value, tabs: [] }),
        h(FlowsPanel, { workspaces, activeWorkspaceId: state.active.value, tabs: [], compact: true }),
      ]) });
      state.app.mount(state.host);
      window.workspaceEmptyTest = state;
    });
    const host = page.locator("#workspace-empty-test");
    assert.equal(await host.locator(".workspace-tree").count(), 1);
    assert.equal(await host.getByText("First workspace private flow", { exact: true }).count(), 1);
    await page.evaluate(async () => {
      window.workspaceEmptyTest.active.value = "";
      await window.workspaceEmptyTest.nextTick();
    });
    assert.equal(await host.locator(".workspace-tree").count(), 0);
    assert.equal(await host.getByText("First workspace private flow", { exact: true }).count(), 0);
    await page.evaluate(() => {
      window.workspaceEmptyTest.app.unmount();
      window.workspaceEmptyTest.host.remove();
      delete window.workspaceEmptyTest;
    });
  } finally {
    await runtime.dispose();
  }
});
