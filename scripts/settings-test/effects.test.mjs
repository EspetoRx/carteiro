import assert from "node:assert/strict";
import { test } from "node:test";
import { createWeb } from "../about-test/about.test.mjs";
import { createSettingsAdapter } from "./scenario.mjs";
import { expect, section } from "./shared.mjs";

async function send(page) {
  return page.evaluate(async () => {
    const { sendHttpRequest } = await import("/src/utils/requests/httpTransport.ts");
    const { useRequestSettings } = await import("/src/utils/requests/requestSettings.ts");
    try {
      return { response: await sendHttpRequest({ request: {
        method: "GET", url: "https://settings.fixture.test/result",
        headers: {}, body: null, auth: null, settings: useRequestSettings().requestSettings.value,
      } }) };
    } catch (error) {
      return { error: error.message };
    }
  });
}

test("General timeout and response-size controls change the actual browser transport behavior", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  try {
    const a = createSettingsAdapter(runtime);
    await a.open("header");
    await a.fill("settings-timeout", 20);
    await page.route("https://settings.fixture.test/**", async route => {
      await new Promise(resolve => setTimeout(resolve, 100));
      await route.fulfill({ body: "late response" });
    });
    assert.match((await send(page)).error, /timed out after 20 ms/);
    await page.unrouteAll({ behavior: "wait" });
    await a.fill("settings-timeout", 30000);
    await a.fill("settings-response-size", 1);
    await page.route("https://settings.fixture.test/**", route => route.fulfill({
      contentType: "text/plain", body: "x".repeat(1024 * 1024 + 1),
    }));
    assert.match((await send(page)).error, /1 MB size limit/);
    await a.fill("settings-response-size", 0);
    assert.equal((await send(page)).response.body_size, 1024 * 1024 + 1);
  } finally {
    await runtime.dispose();
  }
});

test("browser rejects HTTP/1.1, disabled TLS verification, proxy and certificate profiles before sending", async () => {
  const runtime = await createWeb();
  let requests = 0;
  try {
    const a = createSettingsAdapter(runtime);
    await runtime.page.route("https://settings.fixture.test/**", route => {
      requests++;
      return route.fulfill({ body: "should not be sent" });
    });
    await a.open("header");
    await a.select("settings-http-version", 0);
    assert.match((await send(runtime.page)).error, /forcing HTTP\/1.1/);
    await a.select("settings-http-version", 1);
    await a.click("settings-ssl");
    assert.match((await send(runtime.page)).error, /disabling SSL verification/);
    await a.click("settings-ssl");
    await section(a, "proxy");
    await a.fill("settings-proxy-name", "Reserved example proxy");
    await a.fill("settings-proxy-url", "http://proxy.example.com:8080");
    await a.click("settings-proxy-save");
    assert.match((await send(runtime.page)).error, /proxy profiles/);
    await a.click("settings-proxy-delete-0");
    await section(a, "certificates");
    await a.fill("settings-certificate-name", "System roots fixture");
    await a.click("settings-certificate-save");
    assert.match((await send(runtime.page)).error, /client certificate profiles/);
    assert.equal(requests, 0);
  } finally {
    await runtime.dispose();
  }
});

test("settings persist after reload and Automatic follows light/dark OS preference", async () => {
  const runtime = await createWeb();
  try {
    const a = createSettingsAdapter(runtime);
    await a.open("header");
    await a.fill("settings-timeout", 4321);
    await a.fill("settings-response-size", 7);
    await section(a, "appearance");
    await a.click("settings-theme-system");
    for (const [scheme, name] of [["light", "light-default"], ["dark", "dark-default"]]) {
      await runtime.page.emulateMedia({ colorScheme: scheme });
      await runtime.page.waitForFunction(expected => document.documentElement.dataset.themeName === expected, name);
      assert.equal((await a.storage()).scheme, scheme);
    }
    await section(a, "language");
    await a.click("settings-language-fr");
    await expect(a, "settings-language-fr", "pressed", true);
    await a.reload();
    await section(a, "general");
    await expect(a, "settings-timeout", "value", "4321");
    await expect(a, "settings-response-size", "value", "7");
    assert.equal((await a.storage()).lang, "fr");
    await section(a, "appearance");
    await expect(a, "settings-theme-system", "pressed", true);
  } finally {
    await runtime.dispose();
  }
});

test("native proxy secrets use keyring IPC, never localStorage, and selected request settings reach native transport", async () => {
  const runtime = await createWeb();
  try {
    // Simulate only the native boundary; never write to the user's real keyring.
    await runtime.page.evaluate(async () => {
      const { mockIPC } = await import("/node_modules/@tauri-apps/api/mocks.js");
      window.isTauri = true;
      window.settingsNativeCalls = [];
      mockIPC((command, payload) => {
        window.settingsNativeCalls.push({ command, payload });
        if (command === "send_request") return { status: 200, body: "native fixture" };
        if (!["set_proxy_secret", "delete_proxy_secret"].includes(command)) throw new Error(`Unexpected native IPC: ${command}`);
      });
    });
    const a = createSettingsAdapter(runtime);
    await a.open("header");
    await a.fill("settings-timeout", 4567);
    await a.fill("settings-response-size", 2);
    await section(a, "proxy");
    await a.fill("settings-proxy-name", "Synthetic authenticated proxy");
    await a.fill("settings-proxy-url", "https://proxy.example.com:8443");
    await a.click("settings-proxy-auth");
    await a.fill("settings-proxy-username", "test-user");
    await a.fill("settings-proxy-password", "not-a-real-secret");
    await a.click("settings-proxy-save");
    await expect(a, "settings-proxy-name-0", "text", "Synthetic authenticated proxy");
    assert.ok(!JSON.stringify(await a.storage()).includes("not-a-real-secret"));
    await a.click("settings-proxy-edit-0");
    await expect(a, "settings-proxy-password", "value", "");
    await a.click("settings-proxy-save");
    const result = await send(runtime.page);
    assert.equal(result.error, undefined);
    assert.equal(result.response.status, 200);
    const calls = await runtime.page.evaluate(() => window.settingsNativeCalls);
    assert.equal(calls.filter(call => call.command === "set_proxy_secret").length, 1);
    const native = calls.find(call => call.command === "send_request").payload.request.settings;
    assert.equal(native.requestTimeoutMs, 4567);
    assert.equal(native.maxResponseSizeMb, 2);
    assert.equal(native.activeProxyId, native.proxyProfiles[0].id);
    await a.click("settings-proxy-delete-0");
    assert.equal(await runtime.page.evaluate(() => window.settingsNativeCalls.filter(call => call.command === "delete_proxy_secret").length), 1);
    await section(a, "certificates");
    await a.fill("settings-certificate-name", "Native certificate settings");
    await a.click("settings-certificate-save");
    await section(a, "general");
    await a.select("settings-http-version", 0);
    await a.click("settings-ssl");
    assert.equal((await send(runtime.page)).response.status, 200);
    const forwarded = await runtime.page.evaluate(() => window.settingsNativeCalls.filter(call => call.command === "send_request").at(-1).payload.request.settings);
    assert.equal(forwarded.httpVersion, "1.1");
    assert.equal(forwarded.verifySslCertificate, false);
    assert.equal(forwarded.activeCertificateId, forwarded.certificateProfiles[0].id);
  } finally {
    await runtime.dispose();
  }
});

test("native keyring failures are visible and cannot create or delete a successful-looking profile", async () => {
  const runtime = await createWeb();
  try {
    await runtime.page.evaluate(async () => {
      const { mockIPC } = await import("/node_modules/@tauri-apps/api/mocks.js");
      window.isTauri = true;
      window.settingsKeyringFailure = true;
      mockIPC(command => {
        if (!["set_proxy_secret", "delete_proxy_secret"].includes(command)) throw new Error(`Unexpected IPC: ${command}`);
        if (window.settingsKeyringFailure) throw new Error("Fixture keyring unavailable");
      });

    });
    const a = createSettingsAdapter(runtime);
    await a.open("header");
    await section(a, "proxy");
    await a.fill("settings-proxy-name", "Keyring failure fixture");
    await a.fill("settings-proxy-url", "http://proxy.example.com:8080");
    await a.click("settings-proxy-auth");
    await a.fill("settings-proxy-username", "test-user");
    await a.fill("settings-proxy-password", "synthetic-only");
    await a.click("settings-proxy-save");
    await expect(a, "settings-proxy-error", "text", "Fixture keyring unavailable");
    await expect(a, "settings-proxy-row-0", "exists", false);
    await runtime.page.evaluate(() => { window.settingsKeyringFailure = false; });
    await a.click("settings-proxy-save");
    await expect(a, "settings-proxy-name-0", "text", "Keyring failure fixture");
    await runtime.page.evaluate(() => { window.settingsKeyringFailure = true; });
    await a.click("settings-proxy-delete-0");
    await expect(a, "settings-proxy-error", "text", "Fixture keyring unavailable");
    await expect(a, "settings-proxy-name-0", "text", "Keyring failure fixture");
    assert.ok(!JSON.stringify(await a.storage()).includes("synthetic-only"));
  } finally {
    await runtime.dispose();
  }
});

test("a recorded About shortcut changes the executable web action, and reset restores the default", async () => {
  const runtime = await createWeb();
  try {
    const a = createSettingsAdapter(runtime);
    await a.open("header");
    await section(a, "shortcuts");
    const platform = await runtime.page.evaluate(() => {
      const value = navigator.platform.toLowerCase();
      return value.startsWith("mac") ? "macos" : value.startsWith("win") ? "windows" : "linux";
    });
    await a.click(`settings-platform-${platform}`);
    await a.click("settings-shortcut-about-carteiro");
    await a.key("Control+Shift+y");
    assert.equal(await runtime.page.locator(".about-dialog").count(), 0, "Recording cannot execute the action");
    await a.key("Control+Shift+y");
    await runtime.assertOpen();
    await runtime.click("close");
    await a.click("settings-shortcut-reset-about-carteiro");
    await a.key("Control+Shift+y");
    assert.equal(await runtime.page.locator(".about-dialog").count(), 0);
    await runtime.shortcut();
    await runtime.assertOpen();
    await runtime.click("close");
  } finally {
    await runtime.dispose();
  }
});
