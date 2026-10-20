import assert from "node:assert/strict";
import { test } from "node:test";
import { createWeb } from "../../../about-test/about.test.mjs";
import { waitFor } from "../../../about-test/shared.mjs";

async function mountPanel(page, desktop = false) {
  await page.evaluate(async desktop => {
    const { createApp, reactive, h } = await import("/node_modules/.vite/deps/vue.js");
    const { default: Panel } = await import("/src/components/developer-tools/TerminalPanel.vue");
    const calls = [];
    const channels = new Map();
    if (desktop) {
      const { mockIPC } = await import("/node_modules/@tauri-apps/api/mocks.js");
      window.isTauri = true;
      mockIPC((command, args) => {
        calls.push({ command, args });
        if (command === "start_terminal_session") {
          if (window.terminalTest.failStart) throw new Error("Test start failure");
          channels.set(args.sessionId, args.onOutput);
        }
        if (command === "close_terminal_session" && window.terminalTest.failClose) {
          throw new Error("Test close failure");
        }
        return null;
      });
    }
    const state = reactive({
      isOpen: true, activeView: "terminal",
      consoleEntries: [
        { id: "1", timestamp: Date.now(), requestName: "Get users", message: "Success" },
        { id: "2", timestamp: Date.now(), requestName: "Create post", message: "Warning" },
      ],
      gitEntries: [
        { id: "1", timestamp: Date.now(), level: "debug", command: "status", message: "clean" },
        { id: "2", timestamp: Date.now(), level: "info", command: "fetch", message: "origin updated" },
        { id: "3", timestamp: Date.now(), level: "error", command: "push", message: "origin denied" },
      ],
      gitLogLevel: "info", memoryUsage: 10485760, cpuUsage: 12.5,
      storageUsage: 2048, processId: 1234, runtimeSeconds: 90061, openFilesSize: 512,
    });
    const events = [];
    const host = document.createElement("div");
    host.id = "terminal-test";
    host.style.cssText = "position:fixed;bottom:0;left:0;width:100%;z-index:2000000";
    document.body.append(host);
    const app = createApp({
      render: () => h(Panel, {
        ...state, formatBytes: bytes => `${bytes} B`,
        onToggle: () => events.push("toggle"),
        "onSelect-view": view => { state.activeView = view; events.push(view); },
        "onClear-console": () => { state.consoleEntries = []; events.push("clear-console"); },
        "onClear-git-output": () => { state.gitEntries = []; events.push("clear-git-output"); },
        "onUpdate-git-log-level": level => { state.gitLogLevel = level; },
      }),
    });
    window.terminalTest = { app, state, events, calls, channels };
    app.mount(host);
  }, desktop);
  return page.locator("#terminal-test .terminal-panel");
}

test("developer tools preserve filters, view state, performance and persisted resize", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    const panel = await mountPanel(page);
    const views = panel.locator(".terminal-panel__views");
    assert.equal(await views.getByRole("tab").count(), 3);
    await panel.locator(".terminal-panel__console:not(.terminal-panel__git-output)").waitFor();
    assert.equal(await panel.locator(".terminal-panel__console-entry").count(), 2);
    await panel.locator(".terminal-panel__console-actions button").first().click();
    const consoleFilter = panel.locator('input[type="search"]');
    await consoleFilter.fill("GET USERS");
    await waitFor(async () => await panel.locator(".terminal-panel__console-entry").count() === 1, "console filter");
    await views.getByRole("tab").last().click();
    const gitFilter = panel.locator('input[type="search"]');
    await gitFilter.fill("origin denied");
    await waitFor(async () => await panel.locator(".terminal-panel__git-entry").count() === 1, "Git multi-term filter");
    await views.getByRole("tab").nth(1).click();
    assert.equal(await consoleFilter.inputValue(), "GET USERS");
    await panel.locator(".terminal-panel__console-actions button").first().click();
    assert.equal(await panel.locator('input[type="search"]').count(), 0);
    assert.equal(await panel.locator(".terminal-panel__console-entry").count(), 2);
    await panel.locator(".terminal-panel__console-actions button").last().click();
    assert.equal(await panel.locator(".terminal-panel__console-entry").count(), 0);
    await views.getByRole("tab").last().click();
    assert.equal(await gitFilter.inputValue(), "origin denied");
    await gitFilter.fill("");
    await panel.locator("select").selectOption("debug");
    await waitFor(async () => await panel.locator(".terminal-panel__git-entry").count() === 3, "log level update");
    await panel.locator("select").selectOption("off");
    await waitFor(async () => await panel.locator(".terminal-panel__git-entry").count() === 0, "logs off");
    await panel.locator("select").selectOption("info");
    await page.evaluate(() => {
      window.terminalTest.state.gitEntries = Array.from({ length: 60 }, (_, index) => ({
        id: String(index), timestamp: Date.now(), level: "info", command: "fetch", message: `Log ${index}`,
      }));
    });
    const output = panel.locator(".terminal-panel__git-output .terminal-panel__console-output");
    await waitFor(() => output.evaluate(el => el.scrollTop > 0 && el.scrollHeight - el.clientHeight - el.scrollTop < 3), "Git autoscroll");
    const autoScroll = panel.locator(".terminal-panel__git-output .terminal-panel__console-actions button").first();
    await autoScroll.click();
    await output.evaluate(el => { el.scrollTop = 0; });
    await page.evaluate(() => {
      window.terminalTest.state.gitEntries.push({ id: "last", timestamp: Date.now(), level: "info", command: "pull", message: "Latest" });
    });
    await waitFor(async () => await panel.locator(".terminal-panel__git-entry").count() === 61, "new Git entry");
    assert.equal(await output.evaluate(el => el.scrollTop), 0);
    await autoScroll.click();
    await waitFor(() => output.evaluate(el => el.scrollTop > 0), "autoscroll re-enabled");
    await panel.locator(".terminal-panel__git-output .terminal-panel__console-actions button").last().click();
    assert.equal(await panel.locator(".terminal-panel__git-entry").count(), 0);
    await views.getByRole("tab").first().click();
    assert.equal(await panel.locator(".terminal-panel__metric").count(), 2);
    assert.ok((await panel.innerText()).includes("1d 1h 1m 1s"));
    assert.ok((await panel.innerText()).includes("2048 B"));
    const resize = panel.getByRole("separator");
    await resize.focus();
    await resize.press("ArrowUp");
    assert.equal(await resize.getAttribute("aria-valuenow"), "280");
    assert.equal(await page.evaluate(() => localStorage.getItem("carteiro:terminal-height")), "280");
    const bounds = await resize.boundingBox();
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + 2);
    await page.mouse.down();
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y - 80, { steps: 5 });
    await page.mouse.up();
    assert.ok(Number(await resize.getAttribute("aria-valuenow")) > 350);
    await resize.dblclick();
    assert.equal(await resize.getAttribute("aria-valuenow"), "260");
    await panel.locator(".terminal-panel__hide").click();
    assert.equal(await page.evaluate(() => window.terminalTest.events.at(-1)), "toggle");
    await page.evaluate(() => window.terminalTest.app.unmount());
    assert.equal(await page.evaluate(() => document.body.style.cursor), "");
    assert.deepEqual(errors, []);
  } finally {
    await runtime.dispose();
  }
});

test("terminal sessions retain xterm, IPC, switching, errors, themes and cleanup", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    const panel = await mountPanel(page, true);
    const create = panel.locator(".terminal-panel__sessions-toolbar .terminal-panel__actions button");
    await create.click();
    const sessions = panel.locator(".terminal-panel__session");
    await sessions.first().waitFor();
    await waitFor(() => sessions.first().locator(".terminal-panel__session-close").isEnabled(), "session started");
    assert.equal(await panel.locator(".xterm").count(), 1);
    await page.evaluate(() => {
      const { channels } = window.terminalTest;
      [...channels.values()][0].onmessage({ data: [...new TextEncoder().encode("terminal-test-output")], exited: false });
    });
    await waitFor(async () => (await panel.locator(".xterm-rows").innerText()).includes("terminal-test-output"), "terminal output");
    await panel.locator(".xterm-helper-textarea").fill("echo test");
    await waitFor(() => page.evaluate(() => window.terminalTest.calls.some(call => call.command === "write_terminal_input")), "terminal input IPC");
    await create.click();
    await waitFor(async () => await sessions.count() === 2, "second session");
    await waitFor(() => sessions.last().locator(".terminal-panel__session-close").isEnabled(), "second session started");
    await sessions.first().getByRole("tab").click();
    assert.equal(await sessions.first().getByRole("tab").getAttribute("aria-selected"), "true");
    await panel.locator(".terminal-panel__views").getByRole("tab").nth(1).click();
    assert.equal(await panel.locator(".terminal-panel__metric").count(), 6);
    assert.ok((await panel.innerText()).includes("10.0 MB"));
    assert.ok((await panel.innerText()).includes("12.5%"));
    await panel.locator(".terminal-panel__views").getByRole("tab").first().click();
    assert.equal(await panel.locator(".xterm").count(), 2);
    await page.evaluate(() => { document.documentElement.dataset.themeName = "nord"; });
    await waitFor(() => panel.locator(".xterm-viewport").first().evaluate(el => getComputedStyle(el).backgroundColor === "rgb(46, 52, 64)"), "terminal theme update");
    const resize = panel.getByRole("separator");
    await resize.focus();
    await resize.press("ArrowUp");
    await waitFor(() => page.evaluate(() => window.terminalTest.calls.some(call => call.command === "resize_terminal_session")), "terminal resize IPC");
    await page.evaluate(() => { window.terminalTest.failClose = true; });
    await sessions.first().locator(".terminal-panel__session-close").click();
    await panel.getByRole("alert").waitFor();
    assert.ok((await panel.getByRole("alert").innerText()).includes("Test close failure"));
    assert.equal(await sessions.count(), 2);
    await page.evaluate(() => { window.terminalTest.failClose = false; });
    await sessions.first().locator(".terminal-panel__session-close").click();
    await waitFor(async () => await sessions.count() === 1, "closed session");
    assert.equal(await sessions.first().getByRole("tab").getAttribute("aria-selected"), "true");
    await page.evaluate(() => {
      [...window.terminalTest.channels.values()][1].onmessage({ data: [], exited: true });
    });
    await sessions.first().locator(".terminal-panel__session-state").waitFor();
    await sessions.first().locator(".terminal-panel__session-close").click();
    await waitFor(async () => await sessions.count() === 0, "last session closed");
    await panel.locator(".terminal-panel__empty").waitFor();
    await page.evaluate(() => { window.terminalTest.failStart = true; });
    await create.click();
    await panel.getByRole("alert").waitFor();
    assert.ok((await panel.getByRole("alert").innerText()).includes("Test start failure"));
    await page.evaluate(() => { window.terminalTest.failStart = false; });
    await create.click();
    await waitFor(async () => await sessions.count() === 2, "new active session for cleanup");
    await waitFor(() => sessions.last().locator(".terminal-panel__session-close").isEnabled(), "cleanup session started");
    const before = await page.evaluate(() => window.terminalTest.calls.filter(call => call.command === "close_terminal_session").length);
    await page.evaluate(() => window.terminalTest.app.unmount());
    await waitFor(() => page.evaluate(before =>
      window.terminalTest.calls.filter(call => call.command === "close_terminal_session").length > before,
    before), "unmount closes running sessions");
    assert.equal(await panel.count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await runtime.dispose();
  }
});
