import { backdropPoint, selectors, start, stop, waitFor } from "./shared.mjs";

export async function createDesktopDriver(binary, port, nativePort) {
  const base = `http://127.0.0.1:${port}`;
  const args = ["--port", String(port), "--native-port", String(nativePort)];
  if (process.env.TAURI_NATIVE_DRIVER) args.push("--native-driver", process.env.TAURI_NATIVE_DRIVER);
  const driver = start(process.env.TAURI_DRIVER ?? "tauri-driver", args);
  let sessionId;
  let quitConfirmed = false;

  async function request(method, endpoint, body) {
    const response = await fetch(`${base}${endpoint}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const result = await response.json();
    if (!response.ok || result.value?.error) {
      throw new Error(`WebDriver ${endpoint}: ${result.value?.message ?? response.statusText}`);
    }
    return result.value;
  }

  async function command(method, endpoint, body) {
    return request(method, `/session/${sessionId}${endpoint}`, body);
  }

  async function elements(selector) {
    return command("POST", "/elements", { using: "css selector", value: selector });
  }

  async function execute(script, args = []) {
    return command("POST", "/execute/sync", { script, args });
  }

  function elementId(element) {
    return element["element-6066-11e4-a52e-4f735466cecf"];
  }

  async function visible(selector) {
    for (const element of await elements(selector)) {
      if (await command("GET", `/element/${elementId(element)}/displayed`)) return true;
    }
    return false;
  }

  async function click(name) {
    await waitFor(() => visible(selectors[name]), `${name} to be visible`);
    const [element] = await elements(selectors[name]);
    if (name === "backdrop") {
      // Avoid both the centered dialog and the window's resize handles.
      await command("POST", "/actions", {
        actions: [{
          type: "pointer", id: "mouse", parameters: { pointerType: "mouse" },
          actions: [
            { type: "pointerMove", duration: 0, origin: "viewport", ...backdropPoint },
            { type: "pointerDown", button: 0 }, { type: "pointerUp", button: 0 },
          ],
        }],
      });
      await command("DELETE", "/actions");
    } else {
      await command("POST", `/element/${elementId(element)}/click`, {});
    }
  }

  async function quit(method) {
    try {
      if (method === "click") {
        await click("menu");
        await click("quit");
        return;
      }
      await command("POST", "/actions", {
        actions: [{
          type: "key", id: "keyboard",
          actions: [
            { type: "keyDown", value: "\uE009" },
            { type: "keyDown", value: "q" },
            { type: "keyUp", value: "q" },
            { type: "keyUp", value: "\uE009" },
          ],
        }],
      });
    } catch (error) {
      if (/invalid session|no such window|session not found|disconnected/i.test(error.message)) return;
      throw error;
    }
  }

  async function assertQuit() {
    await waitFor(async () => {
      try {
        await command("GET", "/window/handles");
        return false;
      } catch (error) {
        if (/invalid session|no such window|session not found/i.test(error.message)) {
          quitConfirmed = true;
          return true;
        }
        throw error;
      }
    }, "desktop application to quit", 15_000);
  }

  async function windowRect() {
    return command("GET", "/window/rect");
  }

  async function screenRect() {
    return execute("return {x: screen.availLeft, y: screen.availTop, width: screen.availWidth, height: screen.availHeight}");
  }

  async function cursorState(area) {
    const selector = area === "brand" ? selectors.brandMenu : selectors.dragRegion;
    return execute(`const element = document.querySelector(arguments[0]); return {cursor: getComputedStyle(element).cursor, dragging: element.classList.contains('brand-menu-dragging')}`, [selector]);
  }

  async function dragWindow(area, dx, dy, holdMs = 100) {
    const selector = area === "brand" ? selectors.brandMenu : selectors.dragRegion;
    const [element] = await elements(selector);
    if (!element) throw new Error(`Window drag area not found: ${area}`);
    const rect = await command("GET", `/element/${elementId(element)}/rect`);
    const x = Math.round(rect.x + rect.width / 2);
    const y = Math.round(rect.y + rect.height / 2);
    await command("POST", "/actions", {
      actions: [{
        type: "pointer", id: "window-drag", parameters: { pointerType: "mouse" },
        actions: [
          { type: "pointerMove", duration: 0, origin: "viewport", x, y },
          { type: "pointerDown", button: 0 },
          { type: "pause", duration: holdMs },
        ],
      }],
    });
    const cursor = await cursorState(area);
    try {
      await command("POST", "/actions", {
        actions: [{
          type: "pointer", id: "window-drag", parameters: { pointerType: "mouse" },
          actions: [
            { type: "pointerMove", duration: 500, origin: "pointer", x: dx, y: dy },
            { type: "pointerUp", button: 0 },
          ],
        }],
      });
    } finally {
      await command("DELETE", "/actions");
    }
    return cursor;
  }

  async function doubleClickWindowArea(area) {
    const selector = area === "brand" ? selectors.brandMenu : selectors.dragRegion;
    const [element] = await elements(selector);
    if (!element) throw new Error(`Window drag area not found: ${area}`);
    const rect = await command("GET", `/element/${elementId(element)}/rect`);
    const x = Math.round(rect.x + rect.width / 2);
    const y = Math.round(rect.y + rect.height / 2);
    await command("POST", "/actions", {
      actions: [{
        type: "pointer", id: "window-double-click", parameters: { pointerType: "mouse" },
        actions: [
          { type: "pointerMove", duration: 0, origin: "viewport", x, y },
          { type: "pointerDown", button: 0 }, { type: "pointerUp", button: 0 },
          { type: "pause", duration: 100 },
          { type: "pointerDown", button: 0 }, { type: "pointerUp", button: 0 },
        ],
      }],
    });
    await command("DELETE", "/actions");
  }

  async function clickWindowControl(name) {
    const selector = {
      minimize: selectors.windowMinimize,
      maximize: selectors.windowMaximize,
      close: selectors.windowClose,
    }[name];
    if (!selector) throw new Error(`Unknown window control: ${name}`);
    const [element] = await elements(selector);
    if (!element) throw new Error(`Window control not found: ${name}`);
    await command("POST", `/element/${elementId(element)}/click`, {});
  }

  async function windowControlLabel(name) {
    const selector = {
      minimize: selectors.windowMinimize,
      maximize: selectors.windowMaximize,
      close: selectors.windowClose,
    }[name];
    const [element] = await elements(selector);
    if (!element) return null;
    return command("GET", `/element/${elementId(element)}/attribute/aria-label`);
  }

  async function assertMinimized() {
    if (process.platform === "win32") {
      await waitFor(async () => {
        const rect = await windowRect();
        return rect.x <= -30_000 && rect.y <= -30_000;
      }, "desktop window to become minimized");
      return;
    }
    await waitFor(async () => await execute("return document.visibilityState") === "hidden", "desktop window to become minimized");
  }

  async function restoreMinimized(rect) {
    await command("POST", "/window/rect", rect);
    await waitFor(async () => await execute("return document.visibilityState") === "visible", "desktop window to be restored");
  }

  async function assertWindowClosed() {
    await waitFor(async () => {
      try {
        await command("GET", "/window/handles");
        return false;
      } catch (error) {
        if (/invalid session|no such window|session not found/i.test(error.message)) return true;
        throw error;
      }
    }, "desktop window to close", 15_000);
    quitConfirmed = true;
  }

  try {
    const readiness = waitFor(async () => {
      try {
        const response = await fetch(`${base}/status`, { signal: AbortSignal.timeout(1_000) });
        return response.ok;
      } catch (error) {
        if (error.name === "TimeoutError" || error.cause?.code === "ECONNREFUSED") return false;
        throw error;
      }
    }, "tauri-driver to start");
    await Promise.race([
      readiness,
      driver.exited.then(({ code }) => { throw new Error(`tauri-driver exited before readiness (${code}).`); }),
    ]);
    const session = await request("POST", "/session", {
      capabilities: {
        alwaysMatch: { "tauri:options": { application: binary } },
      },
    });
    sessionId = session.sessionId;
    await waitFor(() => visible(selectors.menu), "desktop app header", 30_000);
    await waitFor(async () => !(await visible(".app-loading-backdrop")), "desktop loading screen to close");
    return {
      command,
      click,
      quit,
      assertQuit,
      windowRect,
      screenRect,
      cursorState,
      dragWindow,
      doubleClickWindowArea,
      clickWindowControl,
      windowControlLabel,
      assertMinimized,
      restoreMinimized,
      assertWindowClosed,
      async shortcut() {
        await command("POST", "/actions", {
          actions: [{
            type: "key", id: "keyboard",
            actions: [
              { type: "keyDown", value: "\uE009" },
              { type: "keyDown", value: "\uE008" },
              { type: "keyDown", value: "\uE032" },
              { type: "keyUp", value: "\uE032" },
              { type: "keyUp", value: "\uE008" },
              { type: "keyUp", value: "\uE009" },
            ],
          }],
        });
        await command("DELETE", "/actions");
      },
      async assertOpen() {
        await waitFor(() => visible(selectors.dialog), "About dialog to open");
        const [title] = await elements(`${selectors.dialog} h3`);
        const text = await command("GET", `/element/${elementId(title)}/attribute/aria-label`)
          ?? await command("GET", `/element/${elementId(title)}/text`);
        if (text !== "About Carteiro") throw new Error(`Unexpected dialog title: ${text}`);
      },
      async assertClosed() {
        await waitFor(async () => (await elements(selectors.dialog)).length === 0, "About dialog to be removed");
      },
      async dispose() {
        try {
          if (sessionId && !quitConfirmed) await request("DELETE", `/session/${sessionId}`);
        }
        finally { await stop(driver); }
      },
    };
  } catch (error) {
    try {
      if (sessionId) await request("DELETE", `/session/${sessionId}`);
    } finally {
      await stop(driver);
    }
    throw error;
  }
}
