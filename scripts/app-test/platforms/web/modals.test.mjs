import assert from "node:assert/strict";
import { test } from "node:test";
import { createWeb } from "../../../about-test/about.test.mjs";

test("modal actions wrap only when needed, Git uses the shared header, and Cookie Jar stays large", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.evaluate(async () => {
      const { createApp, h, ref } = await import("/node_modules/.vite/deps/vue.js");
      const { default: BaseModal } = await import("/src/components/common/BaseModal.vue");
      const { default: GitCloneModal } = await import("/src/components/git/GitCloneModal.vue");
      const { default: CookieManagerModal } = await import("/src/components/requests/CookieManagerModal.vue");
      const mode = ref("confirmation");
      const open = ref(true);
      const host = document.createElement("div");
      document.body.append(host);
      const app = createApp({
        setup: () => () => {
          const onClose = () => { open.value = false; };
          if (mode.value === "git") return h(GitCloneModal, { isOpen: open.value, onClose });
          if (mode.value === "cookies") return h(CookieManagerModal, { isOpen: open.value, onClose });
          return h(BaseModal, {
            spec: {
              kind: "confirmation", open: open.value, title: "Responsive actions",
              cancelLabel: "Keep working without saving", confirmLabel: "Save all workspace changes",
            },
            onClose,
          });
        },
      });
      app.mount(host);
      window.modalTest = { app, mode, open };
    });
    await page.setViewportSize({ width: 1280, height: 900 });
    const buttons = page.locator(".save-choice-actions > button");
    const wide = await buttons.evaluateAll(items => items.map(item => {
      const { x, y, width, right } = item.getBoundingClientRect();
      return { x, y, width, right };
    }));
    assert.equal(wide.length, 2);
    assert.equal(wide[0].y, wide[1].y, "Actions share a row when their labels fit");
    assert.ok(wide[0].right <= wide[1].x);

    await page.setViewportSize({ width: 320, height: 700 });
    const narrow = await buttons.evaluateAll(items => items.map(item => {
      const { x, y, right } = item.getBoundingClientRect();
      return { x, y, right };
    }));
    assert.ok(narrow[1].y > narrow[0].y, "Long actions wrap on a narrow viewport");
    assert.ok(narrow.every(item => item.x >= 0 && item.right <= 320));

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.evaluate(() => { window.modalTest.mode.value = "git"; });
    await page.locator(".git-clone-modal .save-choice-header h3").waitFor();
    assert.equal(await page.locator(".git-clone-modal .base-modal-close").count(), 1);
    assert.equal(await page.locator(".git-clone-header").count(), 0);
    assert.equal(await page.locator(".git-clone-modal .save-choice-header").evaluate(
      header => getComputedStyle(header).borderBottomWidth,
    ), "0px");
    await page.locator(".git-clone-modal .base-modal-close").click();
    await page.locator(".git-clone-modal").waitFor({ state: "detached" });

    await page.evaluate(() => {
      window.modalTest.mode.value = "cookies";
      window.modalTest.open.value = true;
    });
    const cookieJar = page.locator(".cookie-manager");
    await cookieJar.waitFor();
    const large = await cookieJar.boundingBox();
    assert.equal(large.width, 1080);
    assert.equal(large.height, 720);
    await page.setViewportSize({ width: 375, height: 700 });
    const small = await cookieJar.boundingBox();
    assert.equal(small.width, 355);
    assert.equal(small.height, 680);
    assert.ok(small.x >= 0 && small.x + small.width <= 375);
    await page.locator("#cookie-manager-close").click();
    await cookieJar.waitFor({ state: "detached" });
    await page.evaluate(() => window.modalTest.app.unmount());
    assert.deepEqual(errors, []);
  } finally {
    await runtime.dispose();
  }
});

test("creating a workspace closes its modal without prompting for a request", async () => {
  const runtime = await createWeb();
  try {
    const result = await runtime.page.evaluate(async () => {
      const { ref, effectScope } = await import("/node_modules/.vite/deps/vue.js");
      const { useWorkspaces } = await import("/src/composables/workspaces/useWorkspaces.ts");
      const { useWorkspaceNavigation } = await import("/src/composables/workspaces/useWorkspaceNavigation.ts");
      const scope = effectScope();
      return scope.run(() => {
        let requestPrompts = 0;
        const workspaceModal = ref(true);
        const app = useWorkspaces(() => {});
        const navigation = useWorkspaceNavigation({
          app,
          environments: { activeEnvId: ref("") },
          workspaceActions: { isCreateWorkspaceModalOpen: workspaceModal },
          openCreateRequestModal: () => { requestPrompts++; },
        });
        navigation.executeCreateWorkspace("Workspace without automatic request");
        const created = app.activeWorkspace.value;
        const closedAfterCreate = !workspaceModal.value;
        workspaceModal.value = true;
        navigation.executeCreateWorkspace(created.name);
        const result = {
          name: created.name, requests: created.requests.length, requestPrompts,
          closedAfterCreate, openAfterDuplicate: workspaceModal.value,
        };
        scope.stop();
        return result;
      });
    });
    assert.deepEqual(result, {
      name: "Workspace without automatic request", requests: 0, requestPrompts: 0,
      closedAfterCreate: true, openAfterDuplicate: true,
    });
  } finally {
    await runtime.dispose();
  }
});
