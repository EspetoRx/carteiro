import assert from "node:assert/strict";
import { test } from "node:test";
import { createWeb } from "../about-test/about.test.mjs";

test("Git clone validates workspace names and the local destination before cloning", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.evaluate(async () => {
      const { createApp, h } = await import("/node_modules/.vite/deps/vue.js");
      const { default: GitCloneModal } = await import("/src/components/git/GitCloneModal.vue");
      const { mockIPC } = await import("/node_modules/@tauri-apps/api/mocks.js");
      const { useI18n } = await import("/src/i18n/index.ts");
      await useI18n().setLocale("en");

      const fixture = { calls: [] };
      window.gitCloneTest = fixture;
      mockIPC(async (command, args) => {
        fixture.calls.push({ command, args });
        if (command === "plugin:dialog|open") return "/fixture/parent";
        if (command === "git_validate_clone_destination") {
          if (args.parentPath === "/fixture/unreachable") throw "parent_not_reachable";
          if (args.folderName === "invalid/name") throw "invalid_folder_name";
          if (args.folderName === "occupied") throw "target_exists";
          return null;
        }
        if (command === "git_clone_repository") return null;
        throw new Error(`Unexpected IPC command: ${command}`);
      });

      const host = document.createElement("div");
      host.id = "git-clone-test";
      document.body.append(host);
      fixture.app = createApp({
        render: () => h(GitCloneModal, {
          isOpen: true,
          workspaces: [{ name: "Alpha" }],
          onClose: () => {},
          onCloned: payload => { fixture.cloned = payload; },
        }),
      });
      fixture.app.mount(host);
    });

    const view = page.locator("#git-clone-test");
    const submit = view.locator("#git-clone-submit");
    await view.locator("#git-clone-url").fill("https://example.test/team/project.git");
    await view.locator("#git-clone-choose-parent").click();
    await view.locator("#git-clone-parent").waitFor();
    await view.locator("#git-clone-folder").fill("Alpha");
    await view.getByText("A workspace with this name already exists.").waitFor();
    assert.equal(await view.locator("#git-clone-folder").getAttribute("aria-invalid"), "true");
    assert.equal(await submit.isDisabled(), true);

    await view.locator("#git-clone-folder").fill("invalid/name");
    await view.getByText("Enter a valid folder name for this operating system.").waitFor();
    assert.equal(await submit.isDisabled(), true);

    await view.locator("#git-clone-folder").fill("occupied");
    await view.getByText("The destination folder already exists.").waitFor();
    assert.equal(await view.locator("#git-clone-folder").getAttribute("aria-invalid"), "true");
    assert.equal(await submit.isDisabled(), true);

    await view.locator("#git-clone-folder").fill("new-repository");
    await view.locator("#git-clone-parent").fill("/fixture/unreachable");
    await view.getByText("Choose an existing, writable parent folder.").waitFor();
    assert.equal(await view.locator("#git-clone-parent").getAttribute("aria-invalid"), "true");
    assert.equal(await submit.isDisabled(), true);

    await view.locator("#git-clone-parent").fill("/fixture/parent");
    await view.locator("#git-clone-folder").fill("new-repository");
    await page.waitForFunction(() => {
      const button = document.querySelector("#git-clone-submit");
      return button && !button.disabled;
    });
    await submit.click();
    await page.waitForFunction(() => window.gitCloneTest.cloned?.name === "new-repository");
    const calls = await page.evaluate(() => window.gitCloneTest.calls);
    assert.ok(calls.some(({ command, args }) =>
      command === "git_validate_clone_destination" &&
      args.parentPath === "/fixture/parent" &&
      args.folderName === "new-repository",
    ));
    assert.ok(calls.some(({ command }) => command === "git_clone_repository"));
    assert.deepEqual(errors, []);
  } finally {
    await runtime.dispose();
  }
});
