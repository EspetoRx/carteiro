import assert from "node:assert/strict";
import { test } from "node:test";
import { createWeb } from "../about-test/about.test.mjs";
import { waitFor } from "../about-test/shared.mjs";

async function mountGit(page, component) {
  await page.route("**/src/utils/workspaces/workspaceProject.ts", route => route.fulfill({
    contentType: "text/javascript",
    body: `
      export * from "/src/utils/workspaces/workspaceProject.ts?fixture-original";
      export async function syncWorkspaceProject(workspace) {
        window.gitTest.syncs.push(workspace.id);
      }
      export async function loadWorkspaceProject() {
        return window.gitTest.state.workspace;
      }
    `,
  }));
  await page.reload();
  await page.evaluate(async component => {
    const { createApp, reactive, h } = await import("/node_modules/.vite/deps/vue.js");
    const { default: View } = await import(`/src/components/git/${component}.vue`);
    const { mockIPC } = await import("/node_modules/@tauri-apps/api/mocks.js");
    const { useI18n } = await import("/src/i18n/index.ts");
    await useI18n().setLocale("en");
    const state = reactive({
      workspace: { id: "ws", name: "Fixture project", projectPath: "/fixture", projectPathSelected: true, folders: [], requests: [], environments: [] },
      gitLogLevel: "trace",
      tabs: [{ id: "open", gitFileEditor: { workspaceId: "ws", path: "src/a.txt" } }],
      activeFilePath: "src/a.txt",
      tab: { id: "history", gitHistory: { workspaceId: "ws", rootPath: "/fixture" } },
      refreshKey: 0,
    });
    const events = [];
    const calls = [];
    const status = {
      isRepository: true, hasRemote: true, branch: "main", upstream: "", tracking: "", files: [],
      status: " M changed.txt\nM  staged.txt\n?? new.txt",
      log: "abc\tFirst commit\tAda",
      graph: "* abc First commit",
      branches: "refs/heads/main\t*\t\t\tabc\tFirst\nrefs/heads/feature\t\t\t\tdef\tFeature\nrefs/remotes/origin/remote\t\t\t\tghi\tRemote\nrefs/remotes/origin/HEAD\t\t\t\tabc\tHEAD",
    };
    const entries = [
      { path: "src", isDirectory: true }, { path: "src/a.txt", isDirectory: false },
      { path: "dest", isDirectory: true }, { path: "root.txt", isDirectory: false },
    ];
    const fixture = {
      state, events, calls, status, entries, syncs: [],
      failCommand: "", failStatus: false, failFiles: false,
      diffStatus: "M\0src/a.txt\0", parentOutput: "abc parent",
    };
    window.gitTest = fixture;
    const historyLog = [
      ["abc", "abc", "Ada", "ada@example.test", "2026-01-01T12:00:00Z", "First commit", "Body text"],
      ["def", "def", "Ben", "ben@example.test", "2026-01-02T12:00:00Z", "Second commit", ""],
    ].map(fields => fields.join("\x1f") + "\x1e").join("\n");
    mockIPC(async (command, args) => {
      calls.push({ command, args });
      if (command === "git_workspace_status") {
        if (fixture.failStatus) throw new Error("Fixture status failure");
        return structuredClone(status);
      }
      if (command === "plugin:dialog|open") return "/other-fixture";
      if (command === "git_workspace_file_diff") return { original: "before", modified: "after" };
      if (command === "git_workspace_list_files") {
        if (fixture.failFiles) throw new Error("Fixture list failure");
        return structuredClone(entries);
      }
      if (command === "git_workspace_read_file") return `contents of ${args.relativePath}`;
      if (command === "git_workspace_file_operation") {
        const { operation, relativePath, destinationPath } = args;
        if (operation === "create_file" || operation === "create_directory") {
          entries.push({ path: relativePath, isDirectory: operation === "create_directory" });
        } else if (operation === "copy") {
          entries.push({ path: destinationPath, isDirectory: false });
        } else if (operation === "move") {
          for (const entry of entries) {
            if (entry.path === relativePath || entry.path.startsWith(`${relativePath}/`)) {
              entry.path = destinationPath + entry.path.slice(relativePath.length);
            }
          }
        } else if (operation === "delete") {
          for (let i = entries.length - 1; i >= 0; i--) {
            if (entries[i].path === relativePath || entries[i].path.startsWith(`${relativePath}/`)) entries.splice(i, 1);
          }
        } else throw new Error(`Unexpected file operation ${operation}`);
        return null;
      }
      if (command !== "git_workspace_command") throw new Error(`Unexpected IPC: ${command}`);
      const gitArgs = args.args;
      if (fixture.failCommand === gitArgs[0]) throw new Error("Fixture command failure");
      if (fixture.blockCommand === gitArgs[0]) await new Promise(resolve => { fixture.releaseCommand = resolve; });
      if (gitArgs[0] === "for-each-ref") return "main\t*\nfeature\t\norigin/HEAD\t";
      if (gitArgs[0] === "log") return historyLog;
      if (gitArgs[0] === "show" && gitArgs.includes("--numstat")) return "3\t1\tsrc/a.txt\n0\t2\troot.txt";
      if (gitArgs[0] === "rev-list") return fixture.parentOutput;
      if (gitArgs[0] === "diff-tree") return fixture.diffStatus;
      if (gitArgs[0] === "show") return gitArgs[1].startsWith("parent:") ? "old content" : "new content";
      if (gitArgs[0] === "remote" && gitArgs.length === 1) return "origin\nbackup";
      if (gitArgs[0] === "stash" && gitArgs[1] === "list") return "stash@{0}\tFixture stash";
      if (gitArgs[0] === "tag" && gitArgs[1] === "--list") return "v1.0";
      if (gitArgs[0] === "add") {
        const paths = gitArgs.slice(2);
        status.status = status.status.split("\n").map(line => paths.includes(line.slice(3)) ? `M  ${line.slice(3)}` : line).join("\n");
      }
      if (gitArgs[0] === "commit") status.status = status.status.split("\n").filter(line => line[0] === " " || line.startsWith("??")).join("\n");
      if (gitArgs[0] === "switch") status.branch = gitArgs.at(-1);
      if (gitArgs[0] === "init") status.isRepository = true;
      if (gitArgs[0] === "clean") status.status = status.status.split("\n").filter(line => `:(literal)${line.slice(3)}` !== gitArgs.at(-1)).join("\n");
      return "Fixture command succeeded";
    });
    const host = document.createElement("div");
    host.id = "git-panels-test";
    host.style.cssText = "position:fixed;inset:0;z-index:2000000;background:var(--bg-main);overflow:auto";
    document.body.append(host);
    const handlers = Object.fromEntries([
      "update-project-path", "reload-workspace", "open-git-diff", "open-git-history",
      "repository-status", "git-output", "git-status", "open-file", "rename-file", "open-diff", "open-file-history",
    ].map(name => [`on${name[0].toUpperCase()}${name.slice(1)}`, payload => events.push([name, payload])]));
    fixture.app = createApp({ render: () => h(View, { ...state, ...handlers }) });
    fixture.app.mount(host);
  }, component);
  return page.locator("#git-panels-test");
}

test("Git panel preserves staging, commits, menus, dialogs, commands and notifications", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("dialog", dialog => dialog.accept());
  try {
    const view = await mountGit(page, "GitPanel");
    await view.locator(".git-commit-message").waitFor();
    await waitFor(() => view.locator(".git-command-form button").isEnabled(), "initial fetch");
    assert.equal(await view.locator(".git-changed-file").count(), 3);
    assert.match(await view.locator(".git-commit-graph").innerText(), /First commit/);
    assert.equal(await view.locator(".git-section-heading").first().evaluate(el => getComputedStyle(el).display), "flex");
    await view.getByRole("button", { name: "Commit", exact: true }).first().click();
    await waitFor(() => view.locator("textarea").evaluate(el => document.activeElement === el), "commit focus");
    await view.locator(".git-changed-file").filter({ hasText: "changed.txt" }).locator("input").check();
    await view.getByRole("button", { name: "Stage selected (1)", exact: true }).click();
    await waitFor(async () => await view.locator(".git-file-group").first().locator(".git-changed-file").count() === 2, "stage selection");
    await view.locator("textarea").fill("Fixture commit");
    await view.locator(".git-commit-button").click();
    await waitFor(() => page.evaluate(() => window.gitTest.calls.some(call => JSON.stringify(call.args?.args) === JSON.stringify(["commit", "-m", "Fixture commit"]))), "commit invocation");
    await waitFor(() => view.locator(".git-command-form button").isEnabled(), "commit finished");
    assert.equal(await view.locator("textarea").inputValue(), "");
    const calls = () => page.evaluate(() => window.gitTest.calls.filter(call => call.command === "git_workspace_command").map(call => call.args.args));
    assert.ok((await calls()).some(args => args[0] === "push"));
    await view.getByRole("button", { name: "Recent commits", exact: true }).first().click();
    assert.ok(await page.evaluate(() => window.gitTest.events.some(([event]) => event === "open-git-history")));
    await view.locator(".git-change-path").first().click();
    assert.ok(await page.evaluate(() => window.gitTest.events.some(([event, payload]) => event === "open-git-diff" && payload.original === "before")));
    const syncCount = await page.evaluate(() => window.gitTest.syncs.length);
    await view.locator(".git-changed-file").getByRole("button", { name: "Discard changes in this file" }).click();
    await waitFor(async () => await view.locator(".git-changed-file").count() === 0, "discard untracked changes");
    assert.ok((await calls()).some(args => args.join(" ") === "clean -fd -- :(literal)new.txt"));
    assert.equal(await page.evaluate(() => window.gitTest.syncs.length), syncCount);

    const more = view.getByRole("button", { name: "More actions", exact: true });
    const menu = view.locator(".git-context-menu");
    async function action(label) {
      if (!await menu.isVisible()) await more.click();
      await menu.locator("details").evaluateAll(items => items.forEach(item => { item.open = true; }));
      await menu.getByRole("button", { name: label, exact: true }).click();
    }
    const dialog = page.locator(".git-action-dialog");
    await action("Create branch…");
    await dialog.waitFor();
    assert.equal(await dialog.evaluate(el => getComputedStyle(el).display), "flex");
    assert.equal(await dialog.locator(".git-dialog-close").evaluate(el => getComputedStyle(el).width), "28px");
    assert.equal(await dialog.locator('button[type="submit"]').evaluate(el => getComputedStyle(el).display), "flex");
    assert.equal(await dialog.locator('button[type="submit"]').evaluate(el => getComputedStyle(el).minHeight), "29px");
    await waitFor(() => dialog.locator("input").first().evaluate(el => document.activeElement === el), "dialog focus");
    await dialog.locator('button[type="submit"]').click();
    await dialog.getByRole("alert").waitFor();
    await dialog.locator("input").fill("topic");
    await page.evaluate(() => { window.gitTest.blockCommand = "switch"; });
    await dialog.locator('button[type="submit"]').click();
    await waitFor(() => dialog.locator('button[type="submit"]').isDisabled(), "dialog busy");
    assert.equal(await dialog.locator('button[type="submit"]').innerText(), "Running…");
    await page.keyboard.press("Escape");
    assert.equal(await dialog.isVisible(), true);
    await page.evaluate(() => { window.gitTest.blockCommand = ""; window.gitTest.releaseCommand(); });
    await dialog.waitFor({ state: "hidden" });
    assert.ok((await calls()).some(args => JSON.stringify(args) === JSON.stringify(["switch", "--create", "topic"])));
    await action("Check out to…");
    await dialog.waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await action("Add Remote…");
    await dialog.waitFor();
    await dialog.locator("input").last().fill("https://example.test/repo.git");
    await dialog.locator('button[type="submit"]').click();
    await dialog.waitFor({ state: "hidden" });
    assert.ok((await calls()).some(args => args.join(" ") === "remote add origin https://example.test/repo.git"));
    await action("Create Tag…");
    await dialog.waitFor();
    await dialog.locator("input").fill("v2");
    await dialog.locator('button[type="submit"]').click();
    await dialog.waitFor({ state: "hidden" });
    assert.ok((await calls()).some(args => args.join(" ") === "tag v2 HEAD"));
    await action("Apply Stash…");
    await dialog.waitFor();
    await dialog.locator('button[type="submit"]').click();
    await dialog.waitFor({ state: "hidden" });
    assert.ok((await calls()).some(args => args.join(" ") === "stash apply stash@{0}"));
    await page.evaluate(() => { window.gitTest.failCommand = "remote"; });
    await action("Add Remote…");
    await waitFor(() => page.evaluate(() => window.gitTest.events.some(([event, payload]) => event === "git-status" && payload.message.includes("Fixture command failure"))), "menu error notification");
    await page.evaluate(() => { window.gitTest.failCommand = ""; });
    await page.mouse.click(1000, 600);

    const input = view.locator(".git-command-form input");
    await input.fill('log --format="two words"');
    await input.press("Enter");
    await waitFor(async () => (await calls()).some(args => args.join("|") === "log|--format=two words"), "quoted arguments");
    await waitFor(() => view.locator(".git-command-form button").isEnabled(), "custom command finished");
    await input.fill('log "unterminated');
    await input.press("Enter");
    await waitFor(() => page.evaluate(() => window.gitTest.events.at(-1)?.[1]?.state === "error"), "invalid quote notification");
    await page.evaluate(() => { window.gitTest.state.gitLogLevel = "off"; });
    const outputCount = await page.evaluate(() => window.gitTest.events.filter(([event]) => event === "git-output").length);
    await input.fill("status");
    await input.press("Enter");
    await waitFor(() => view.locator(".git-command-form button").isEnabled(), "logging disabled command");
    assert.equal(await page.evaluate(() => window.gitTest.events.filter(([event]) => event === "git-output").length), outputCount);
    await page.evaluate(() => { window.gitTest.state.workspace = undefined; });
    await view.getByText("Select a workspace to use Git.").waitFor();
    await page.evaluate(() => {
      window.gitTest.state.workspace = { id: "empty", name: "Empty", folders: [], requests: [], environments: [] };
    });
    await view.getByRole("button", { name: "Choose workspace folder" }).click();
    await waitFor(() => page.evaluate(() => window.gitTest.events.some(([event, payload]) => event === "update-project-path" && payload.path === "/other-fixture")), "folder selection");
    await page.evaluate(() => {
      window.gitTest.status.isRepository = false;
      Object.assign(window.gitTest.state.workspace, { projectPath: "/empty-fixture", projectPathSelected: true });
    });
    await view.getByRole("button", { name: "Initialize Git repository" }).click();
    await waitFor(() => view.locator(".git-commit-message").isVisible(), "repository initialization");
    assert.ok((await calls()).some(args => args[0] === "init"));
    await page.evaluate(() => window.gitTest.app.unmount());
    assert.deepEqual(errors, []);
  } finally {
    await runtime.dispose();
  }
});

test("Git files preserve tree state, create/rename focus, clipboard, file events and errors", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const errors = [];
  const confirmations = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("dialog", async dialog => { confirmations.push(dialog.message()); await dialog.accept(); });
  try {
    const view = await mountGit(page, "GitFilesPanel");
    const namedRow = name => view.locator(".git-files-entry").filter({ has: page.locator(".git-files-entry-name", { hasText: new RegExp(`^${name}$`) }) });
    const file = namedRow("a.txt");
    await file.waitFor();
    assert.equal(await file.evaluate(el => el.classList.contains("active-document") && el.classList.contains("open")), true);
    await file.dblclick();
    assert.ok(await page.evaluate(() => window.gitTest.events.some(([event, payload]) => event === "open-file" && payload.content === "contents of src/a.txt")));
    await view.locator(".git-files-header-actions button").first().click();
    const draft = view.locator(".git-files-create-row input");
    await draft.waitFor();
    await waitFor(() => draft.evaluate(el => el === document.activeElement), "new file focus");
    await draft.fill("../invalid");
    await draft.press("Enter");
    await view.locator(".git-files-error").waitFor();
    await draft.fill("created.txt");
    await draft.press("Enter");
    await namedRow("created.txt").waitFor();
    assert.ok(await page.evaluate(() => window.gitTest.events.some(([event, payload]) => event === "open-file" && payload.path === "src/created.txt" && payload.content === "")));

    async function context(name, action) {
      const entry = namedRow(name);
      await entry.hover();
      await entry.locator(".git-files-context-trigger").click();
      await entry.locator(".git-files-context-menu").getByRole("button", { name: action, exact: true }).click();
    }
    await context("created.txt", "Rename");
    await draft.waitFor();
    await waitFor(() => draft.evaluate(el => el.selectionStart === 0 && el.selectionEnd === el.value.length), "rename selection");
    await draft.fill("renamed.txt");
    await draft.press("Enter");
    await namedRow("renamed.txt").waitFor();
    assert.ok(await page.evaluate(() => window.gitTest.events.some(([event, payload]) => event === "rename-file" && payload.oldPath === "src/created.txt" && payload.newPath === "src/renamed.txt")));
    await context("renamed.txt", "Copy");
    await namedRow("dest").click();
    await page.keyboard.press("Control+v");
    await waitFor(() => page.evaluate(() => window.gitTest.entries.some(entry => entry.path === "dest/renamed.txt")), "clipboard copy");
    await context("root.txt", "Cut");
    await namedRow("dest").click();
    await page.keyboard.press("Control+v");
    await waitFor(() => page.evaluate(() => window.gitTest.entries.some(entry => entry.path === "dest/root.txt") && !window.gitTest.entries.some(entry => entry.path === "root.txt")), "clipboard move");
    await context("root.txt", "Delete");
    await waitFor(() => page.evaluate(() => !window.gitTest.entries.some(entry => entry.path === "dest/root.txt")), "delete file");
    assert.equal(confirmations.length, 2);
    await view.locator(".git-files-header-actions button").nth(1).click();
    await draft.fill("new-folder");
    await draft.press("Escape");
    assert.equal(await draft.count(), 0);
    await page.evaluate(() => { window.gitTest.failFiles = true; });
    await view.locator(".git-files-header-actions button").last().click();
    await waitFor(async () => (await view.locator(".git-files-error").innerText()).includes("Fixture list failure"), "file list error");
    await page.evaluate(() => {
      window.gitTest.failFiles = false;
      window.gitTest.state.workspace = { ...window.gitTest.state.workspace, id: "other", projectPath: "" };
    });
    await view.locator(".git-files-empty").waitFor();
    await page.evaluate(() => window.gitTest.app.unmount());
    assert.deepEqual(errors, []);
  } finally {
    await runtime.dispose();
  }
});

test("Git history preserves filters, grouped statistics, diffs, file history and rename/add/delete handling", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    const view = await mountGit(page, "GitHistoryTab");
    const commits = view.locator(".git-history-commit");
    await waitFor(async () => await commits.count() === 2, "history log");
    const search = view.locator(".git-history-search input");
    await search.fill("ada first");
    await waitFor(async () => await commits.count() === 1, "multi-term commit search");
    await search.fill("");
    await view.locator(".git-history-filter select").last().selectOption("Ben");
    await waitFor(async () => await commits.count() === 1, "author filter");
    await view.locator(".git-history-filter select").last().selectOption("");
    await commits.first().click();
    await view.locator(".git-history-details").waitFor();
    await waitFor(async () => await view.locator(".git-history-file").count() === 2, "commit files");
    assert.match(await view.locator(".git-history-total-stats").innerText(), /2.*\+3.*−3/);
    const fileSearch = view.locator(".git-history-file-search input");
    await fileSearch.fill("src/");
    await waitFor(async () => await view.locator(".git-history-file").count() === 1, "file search");
    assert.equal(await view.locator(".git-history-addition-meter").first().evaluate(el => el.style.width), "75%");
    const directory = view.locator(".git-history-directory-heading");
    await directory.click();
    assert.equal(await view.locator(".git-history-file").count(), 0);
    await directory.click();
    await view.locator(".git-history-file-action").first().click();
    await waitFor(() => page.evaluate(() => window.gitTest.events.some(([event]) => event === "open-diff")), "historical diff");
    assert.deepEqual(await page.evaluate(() => {
      const payload = window.gitTest.events.find(([event]) => event === "open-diff")[1];
      return { original: payload.original, modified: payload.modified, parent: payload.historyCommit.parentHash };
    }), { original: "old content", modified: "new content", parent: "parent" });
    await view.locator(".git-history-file-action").last().click();
    assert.deepEqual(await page.evaluate(() => window.gitTest.events.at(-1)), ["open-file-history", { workspaceId: "ws", rootPath: "/fixture", path: "src/a.txt" }]);
    for (const fixture of [
      { status: "R100\0old.txt\0new.txt\0", path: "new.txt", parent: "abc parent", original: "old content", modified: "new content" },
      { status: "A\0new.txt\0", path: "new.txt", parent: "abc", original: "", modified: "new content" },
      { status: "D\0old.txt\0", path: "old.txt", parent: "abc parent", original: "old content", modified: "" },
    ]) {
      const result = await page.evaluate(async fixture => {
        window.gitTest.diffStatus = fixture.status;
        window.gitTest.parentOutput = fixture.parent;
        const { getGitHistoryDiff } = await import("/src/utils/git/history/gitHistoryDiff.ts");
        return getGitHistoryDiff("/fixture", { hash: "abc", shortHash: "abc" }, fixture.path);
      }, fixture);
      assert.equal(result.original, fixture.original);
      assert.equal(result.modified, fixture.modified);
    }
    await page.evaluate(() => {
      window.gitTest.diffStatus = "M\0src/a.txt\0";
      window.gitTest.parentOutput = "abc parent";
      window.gitTest.state.tab = { id: "file-history", gitFileHistory: { workspaceId: "ws", rootPath: "/fixture", path: "src/a.txt" } };
    });
    await view.locator(".git-history-file-heading").waitFor();
    await waitFor(() => view.locator(".git-history-refresh").isEnabled(), "file history refreshed");
    assert.equal(await view.locator(".git-history-filter").count(), 0);
    assert.equal(await view.locator(".git-history-details").count(), 0);
    await commits.last().click();
    await waitFor(() => page.evaluate(() => window.gitTest.events.filter(([event]) => event === "open-diff").length === 2), "file history opens diff");
    await page.evaluate(() => { window.gitTest.failCommand = "log"; window.gitTest.state.refreshKey++; });
    await waitFor(async () => (await view.locator(".git-history-error").innerText()).includes("Fixture command failure"), "history error");
    await page.evaluate(() => window.gitTest.app.unmount());
    assert.deepEqual(errors, []);
  } finally {
    await runtime.dispose();
  }
});
