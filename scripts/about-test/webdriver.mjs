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
