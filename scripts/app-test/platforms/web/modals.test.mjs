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
      const danger = ref(false);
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
              danger: danger.value,
            },
            onClose,
          });
        },
      });
      app.mount(host);
      window.modalTest = { app, mode, open, danger };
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
    assert.ok(await buttons.evaluateAll(items => items.every(item => item.querySelector("svg"))));
    assert.ok(await buttons.evaluateAll(items => items.every(item => {
      const icon = item.querySelector("svg").getBoundingClientRect();
      const button = item.getBoundingClientRect();
      return Math.abs((icon.top + icon.height / 2) - (button.top + button.height / 2)) <= 1;
    })), "Action icons align vertically with their buttons");
    await page.evaluate(() => { window.modalTest.danger.value = true; });
    assert.ok(await page.locator(".save-choice-actions > button:last-child").evaluate(
      button => button.classList.contains("base-modal-confirm-danger") && Boolean(button.querySelector("svg")),
    ), "Destructive confirmation actions have an icon and danger styling");
    await page.evaluate(() => { window.modalTest.danger.value = false; });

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
    const gitControls = page.locator(".git-clone-modal input");
    const gitControlData = await gitControls.evaluateAll(fields => fields.map(field => {
      const label = [...field.labels].find(item => item.getBoundingClientRect().height > 0);
      const wrapped = label?.contains(field);
      return {
        height: getComputedStyle(field).height,
        labelAbove: Boolean(label && (wrapped
          ? getComputedStyle(label).flexDirection === "column"
          : label.getBoundingClientRect().bottom <= field.getBoundingClientRect().top)),
      };
    }));
    assert.equal(gitControlData.length, 3);
    assert.ok(gitControlData.every(item => item.height === "40px" && item.labelAbove), JSON.stringify(gitControlData));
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

test("modal form controls have consistent dimensions and visible associated labels", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  try {
    await page.evaluate(async () => {
      const { createApp, h, ref } = await import("/node_modules/.vite/deps/vue.js");
      const { default: CreateRequestModal } = await import("/src/components/requests/CreateRequestModal.vue");
      const { default: WorkspaceCreateModal } = await import("/src/components/workspaces/WorkspaceCreateModal.vue");
      const { default: PasteRequestModal } = await import("/src/components/requests/PasteRequestModal.vue");
      const mode = ref("request");
      const host = document.createElement("div");
      document.body.append(host);
      const app = createApp({
        setup: () => () => {
          if (mode.value === "workspace") {
            return h(WorkspaceCreateModal, { isOpen: true, workspaces: [] });
          }
          if (mode.value === "paste") return h(PasteRequestModal, { isOpen: true });
          return h(CreateRequestModal, { isOpen: true });
        },
      });
      app.mount(host);
      window.modalControlsTest = { app, mode };
    });

    const requestDialog = page.locator(".create-request-dialog");
    await requestDialog.waitFor();
    const requestFields = requestDialog.locator("input:not([type=checkbox]), select");
    assert.equal(await requestFields.count(), 3);
    const requestControlData = await requestFields.evaluateAll(fields => fields.map(field => {
      const label = [...field.labels ?? []].find(item => item.getBoundingClientRect().height > 0);
      return {
        height: getComputedStyle(field).height,
        fontSize: getComputedStyle(field).fontSize,
        labelAbove: Boolean(label && label.getBoundingClientRect().bottom <= field.getBoundingClientRect().top),
      };
    }));
    assert.ok(requestControlData.every(item => item.height === "40px" && item.fontSize === "14px"));
    assert.ok(requestControlData.every(item => item.labelAbove), "Each request control has a visible label above it");

    await page.evaluate(() => { window.modalControlsTest.mode.value = "workspace"; });
    const workspaceDialog = page.locator(".workspace-create-dialog");
    await workspaceDialog.waitFor();
    const workspaceInput = workspaceDialog.locator("#workspace-create-name");
    assert.equal(await workspaceInput.evaluate(input => input.labels.length), 1);
    assert.equal(await workspaceInput.evaluate(input => getComputedStyle(input).height), "40px");
    assert.ok(await workspaceDialog.locator(".workspace-create-label").isVisible());

    await page.evaluate(() => { window.modalControlsTest.mode.value = "paste"; });
    const pasteDialog = page.locator(".paste-request-modal");
    await pasteDialog.waitFor();
    const pasteInput = pasteDialog.locator("#paste-request-input");
    assert.equal(await pasteInput.evaluate(input => input.labels.length), 1);
    assert.ok(await pasteDialog.locator(".paste-request-label").isVisible());
    await page.evaluate(() => window.modalControlsTest.app.unmount());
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
