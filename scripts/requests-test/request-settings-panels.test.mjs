import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { test } from "node:test";
import { createWeb } from "../about-test/about.test.mjs";
import { waitFor } from "../about-test/shared.mjs";

async function mountPanel(page, kind) {
  if (kind === "request") {
    await page.route("**/node_modules/.vite/deps/@guolao_vue-monaco-editor.js*", route => route.fulfill({
      contentType: "text/javascript",
      body: `
        import { defineComponent, h, onMounted } from "/node_modules/.vite/deps/vue.js";
        export const VueMonacoEditor = defineComponent({
          props: ["value", "language"], emits: ["update:value", "mount"],
          setup(props, { emit }) {
            const disposed = { dispose() {} };
            const editor = {
              layout() { window.panelTest.layouts++; },
              getModel() { return { getValue: () => props.value || "", getPositionAt: offset => ({ lineNumber: 1, column: offset + 1 }) }; },
              createDecorationsCollection() { return { set() {}, clear() {} }; },
              onDidChangeModelContent() { return disposed; }, onDidChangeModel() { return disposed; }, onDidDispose() { return disposed; },
            };
            const monaco = {
              languages: {
                json: { jsonDefaults: { setDiagnosticsOptions: options => { window.panelTest.jsonOptions = options; } } },
                CompletionItemKind: { Variable: 1 },
                registerCompletionItemProvider(language, provider) { window.panelTest.providers.push({ language, provider }); return disposed; },
              },
            };
            onMounted(() => emit("mount", editor, monaco));
            return () => h("textarea", {
              class: "panel-test-editor", "data-language": props.language, value: props.value,
              onInput: event => emit("update:value", event.target.value),
            });
          },
        });
      `,
    }));
    await page.reload();
  }
  await page.evaluate(async kind => {
    const { createApp, h, reactive } = await import("/node_modules/.vite/deps/vue.js");
    const paths = {
      request: "/src/components/requests/RequestPanel.vue",
      response: "/src/components/requests/ResponsePanel.vue",
      settings: "/src/components/settings/SettingsTab.vue",
    };
    const { default: View } = await import(paths[kind]);
    const { useI18n } = await import("/src/i18n/index.ts");
    await useI18n().setLocale("en");
    const state = reactive(kind === "request" ? {
      method: "POST", url: "{{baseUrl}}/items", envVariables: { baseUrl: "https://example.test:8443" },
      response: { status: 200, status_text: "OK", elapsed_ms: 1, headers: {}, body: "{}" },
      loading: false, testResult: null, horizontalLayout: false, showLayoutToggle: true,
      headerParams: [], queryParams: [], auth: { type: "none" }, body: '{"ok":true}',
      preRequestScript: "", postRequestScript: "", testScript: "",
    } : kind === "response" ? {
      response: { status: 200, status_text: "OK", elapsed_ms: 12, headers: { "content-type": "text/plain", "x-fixture": "present" }, body: "alpha beta alpha\n" },
      error: null,
      testResult: { assertions: [{ name: "ok", passed: true }], durationMs: 1 },
      postRequestResult: { assertions: [{ name: "post failure", passed: false, message: "details" }], logs: ["fixture log"], durationMs: 2 },
    } : { themeMode: "dark" });
    const events = [];
    const host = document.createElement("div");
    host.id = "panel-test";
    host.style.cssText = "position:fixed;inset:0;z-index:2000000;background:var(--bg-main);display:flex";
    document.body.append(host);
    const handlers = Object.fromEntries(["headerParams", "queryParams", "auth", "body", "preRequestScript", "postRequestScript", "testScript"]
      .map(name => [`onUpdate:${name}`, value => { state[name] = value; events.push([name]); }]));
    Object.assign(handlers, {
      "onCookie-manager": () => events.push(["cookies"]),
      "onToggle-panel-layout": () => events.push(["layout"]),
      "onRun-post-request-script": () => events.push(["run-script"]),
      "onSet-theme": mode => { state.themeMode = mode; events.push(["theme", mode]); },
    });
    const fixture = { state, events, providers: [], layouts: 0, app: createApp({ render: () => h(View, { ...state, ...handlers, style: { flex: "1", minWidth: "0" } }) }) };
    window.panelTest = fixture;
    fixture.app.mount(host);
  }, kind);
  return page.locator("#panel-test");
}

test("request panel preserves models, generated headers, auth, editor state, overflow and script help", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    const view = await mountPanel(page, "request");
    const tabs = view.locator(".tabs-list");
    const state = () => page.evaluate(() => JSON.parse(JSON.stringify(window.panelTest.state)));
    await tabs.getByRole("button", { name: "Body", exact: true }).waitFor();
    assert.equal((await state()).headerParams.find(header => header.key === "Host").value, "example.test:8443");
    assert.equal((await state()).headerParams.find(header => header.key === "Content-Length").value, "11");
    await tabs.getByRole("button", { name: "Headers" }).click();
    await view.locator(".auto-headers-toolbar").waitFor();
    await view.getByRole("button", { name: "Show generated headers" }).click();
    assert.equal(await view.getByRole("button", { name: "Hide generated headers" }).getAttribute("aria-pressed"), "true");
    await tabs.getByRole("button", { name: "Body", exact: true }).click();
    const body = view.locator(".body-container textarea");
    await body.fill("{{baseUrl}}");
    await waitFor(async () => (await state()).body === "{{baseUrl}}", "body model");
    await view.locator(".body-types input[value=text]").check();
    await waitFor(async () => (await state()).headerParams.find(header => header.key === "Content-Type").value === "text/plain", "body content type");
    assert.equal(await body.getAttribute("data-language"), "plaintext");
    await body.fill("\u00e9");
    await waitFor(async () => (await state()).headerParams.find(header => header.key === "Content-Length").value === "2", "UTF-8 content length");
    await page.evaluate(() => {
      window.panelTest.state.headerParams.find(header => header.key === "Host").value = "override.test";
      window.panelTest.state.envVariables = { baseUrl: "https://changed.test" };
    });
    await waitFor(async () => (await state()).headerParams.find(header => header.key === "Host").autoGeneratedDefaultValue === "changed.test", "environment host update");
    assert.equal((await state()).headerParams.find(header => header.key === "Host").value, "override.test");
    await body.fill("{{baseUrl}}");
    assert.equal(await page.evaluate(() => window.panelTest.providers.length), 2);
    assert.equal(await page.evaluate(() => window.panelTest.jsonOptions.validate), false);
    const suggestions = await page.evaluate(() => {
      const model = { getValueInRange: () => "{{", getWordUntilPosition: () => ({ startColumn: 1, endColumn: 3 }) };
      return window.panelTest.providers[0].provider.provideCompletionItems(model, { lineNumber: 1, column: 3 }).suggestions;
    });
    assert.equal(suggestions[0].label, "{{baseUrl}}");
    await tabs.getByRole("button", { name: "Params" }).click();
    assert.equal(await body.isVisible(), false);
    await tabs.getByRole("button", { name: "Body", exact: true }).click();
    assert.equal(await body.inputValue(), "{{baseUrl}}");
    assert.ok(await page.evaluate(() => window.panelTest.layouts > 0));
    await page.evaluate(() => { window.panelTest.state.method = "GET"; });
    await waitFor(async () => await tabs.getByRole("button", { name: "Body", exact: true }).count() === 0, "GET excludes body");
    assert.equal(await tabs.getByRole("button", { name: "Params" }).evaluate(el => el.classList.contains("active")), true);
    assert.equal((await state()).headerParams.some(header => header.key === "Content-Length"), false);
    await page.evaluate(() => { window.panelTest.state.auth = { type: "basic", basicUsername: "tester", basicPassword: "fixture" }; });
    await waitFor(async () => (await state()).headerParams.some(header => header.key === "Authorization" && header.value === `Basic ${Buffer.from("tester:fixture").toString("base64")}`), "basic authentication header");
    await page.evaluate(() => { window.panelTest.state.auth = { type: "apiKey", apiKeyKey: "fixture-key", apiKeyValue: "value", apiKeyAddTo: "query" }; });
    await waitFor(async () => (await state()).queryParams.some(param => param.key === "fixture-key" && param.isApiKey), "API key query model");
    assert.equal((await state()).headerParams.some(header => header.key === "Authorization"), false);
    await page.evaluate(() => { window.panelTest.state.auth = { ...window.panelTest.state.auth, apiKeyAddTo: "header" }; });
    await waitFor(async () => (await state()).headerParams.some(header => header.key === "fixture-key" && header.isApiKey), "API key header model");
    assert.equal((await state()).queryParams.length, 0);
    await page.evaluate(() => { window.panelTest.state.auth = { type: "bearer", bearerToken: "fixture-token" }; });
    await waitFor(async () => (await state()).headerParams.some(header => header.key === "Authorization" && header.value.endsWith("fixture-token")), "bearer authentication");
    assert.equal((await state()).headerParams.some(header => header.key === "fixture-key"), false);
    await page.evaluate(() => { window.panelTest.state.auth = { type: "none" }; });
    await waitFor(async () => !(await state()).headerParams.some(header => header.key === "Authorization"), "authentication cleanup");
    await tabs.getByRole("button", { name: "Script", exact: true }).click();
    await view.locator(".script-container textarea").fill("pre fixture");
    await view.locator(".script-container .test-help-button").click();
    await view.getByRole("heading", { name: "Pre-request Script Reference" }).waitFor();
    await view.getByRole("button", { name: "Close pre-request script reference" }).click();
    await view.locator(".script-type-selector select").selectOption("post-response");
    await view.locator(".post-request-editor-wrapper textarea").fill("post fixture");
    await view.locator(".post-request-run-button").click();
    assert.deepEqual(await page.evaluate(() => window.panelTest.events.at(-1)), ["run-script"]);
    await view.locator(".script-container .test-help-button").click();
    await view.getByRole("dialog").waitFor();
    await view.getByRole("dialog").getByRole("button").click();
    await tabs.getByRole("button", { name: "Tests", exact: true }).click();
    await view.locator(".tests-container textarea").fill("test fixture");
    await view.getByRole("button", { name: "Open test script reference" }).click();
    await view.getByRole("heading", { name: "Tests Script Reference" }).waitFor();
    await view.getByRole("button", { name: "Close test script reference" }).click();
    assert.equal((await state()).preRequestScript, "pre fixture");
    assert.equal((await state()).postRequestScript, "post fixture");
    assert.equal((await state()).testScript, "test fixture");
    await view.locator(".cookie-manager-shortcut").click();
    assert.deepEqual(await page.evaluate(() => window.panelTest.events.at(-1)), ["cookies"]);
    await view.locator(".panel-layout-toggle").click();
    assert.deepEqual(await page.evaluate(() => window.panelTest.events.at(-1)), ["layout"]);
    await page.setViewportSize({ width: 320, height: 850 });
    const expand = view.locator(".tabs-expand-shortcut");
    await expand.waitFor();
    await expand.click();
    const menu = view.locator(".tabs-expand-menu");
    await menu.waitFor();
    await menu.getByRole("menuitemradio").first().click();
    await menu.waitFor({ state: "hidden" });
    await page.setViewportSize({ width: 1280, height: 850 });
    await page.evaluate(() => window.panelTest.app.unmount());
    assert.deepEqual(errors, []);
  } finally {
    await runtime.dispose();
  }
});

test("response panel preserves search, previews, headers, assertions, logs and downloads", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    const view = await mountPanel(page, "response");
    await view.locator(".response-line").first().waitFor();
    await view.locator(".search-toggle-btn").click();
    const search = view.locator(".search-input");
    await waitFor(() => search.evaluate(el => document.activeElement === el), "response search focus");
    await search.fill("alpha");
    await waitFor(async () => await view.locator(".search-match").count() === 2, "body search matches");
    assert.equal(await view.locator(".match-counter").innerText(), "1/2");
    await search.press("Enter");
    await waitFor(async () => await view.locator(".match-counter").innerText() === "2/2", "next match");
    await view.locator(".nav-arrow").first().click();
    assert.equal(await view.locator(".match-counter").innerText(), "1/2");
    assert.equal(await view.locator(".search-match.active").evaluate(el => getComputedStyle(el).backgroundColor), "rgb(241, 140, 20)");
    await view.getByRole("button", { name: "Preview", exact: true }).click();
    const preview = view.frameLocator(".preview-iframe");
    await preview.locator(".preview-search-match.active").waitFor();
    assert.equal(await preview.locator(".preview-search-match").count(), 2);
    assert.equal(await preview.locator("body").evaluate(el => getComputedStyle(el).padding), "12px");
    await view.getByRole("button", { name: "Headers", exact: true }).click();
    assert.match(await view.locator(".response-headers-table").innerText(), /x-fixture\s+present/);
    await view.getByRole("button", { name: "Tests", exact: true }).click();
    assert.match(await view.locator(".response-test-results").innerText(), /Pass\s+ok/);
    await view.getByRole("button", { name: "Script output", exact: true }).click();
    assert.match(await view.locator(".response-test-results").innerText(), /fixture log/);
    assert.match(await view.locator(".response-test-results").innerText(), /post failure/);
    await page.evaluate(() => {
      navigator.clipboard.writeText = async text => { window.panelTest.copied = text; };
    });
    await view.getByRole("button", { name: "Copy response", exact: true }).click();
    await waitFor(() => page.evaluate(() => window.panelTest.copied === "alpha beta alpha\n"), "clipboard");
    const pending = page.waitForEvent("download");
    await view.getByRole("button", { name: "Download response", exact: true }).click();
    const download = await pending;
    assert.equal(await fs.readFile(await download.path(), "utf8"), "alpha beta alpha\n");
    await search.fill("");
    await page.evaluate(() => {
      window.panelTest.state.response = { ...window.panelTest.state.response, body: '{"value":"<b>not markup</b>"}' };
    });
    await waitFor(async () => await view.locator(".response-line").count() === 3, "formatted JSON lines");
    assert.match(await view.locator(".response-body-text").innerText(), /<b>not markup<\/b>/);
    assert.equal(await view.locator(".response-body-text b").count(), 0);
    await page.evaluate(() => {
      window.panelTest.state.response = { ...window.panelTest.state.response, headers: { "content-type": "text/html" }, body: "<!doctype html><html><head></head><body><h1>fixture HTML</h1></body></html>" };
    });
    await view.getByRole("button", { name: "Preview", exact: true }).click();
    await preview.getByRole("heading", { name: "fixture HTML" }).waitFor();
    await page.evaluate(() => {
      const revoke = URL.revokeObjectURL.bind(URL);
      window.panelTest.revokedUrls = [];
      URL.revokeObjectURL = url => { window.panelTest.revokedUrls.push(url); revoke(url); };
    });
    await page.evaluate(() => {
      window.panelTest.state.response = { status: 200, status_text: "OK", elapsed_ms: 1, headers: { "content-type": "application/octet-stream" }, is_binary: true, body_base64: "AQID", body_size: 3, body: "" };
    });
    await view.locator(".response-binary-info").waitFor();
    assert.equal(await view.getByRole("button", { name: "Preview", exact: true }).count(), 0);
    assert.match(await view.locator(".response-binary-info").innerText(), /3 B/);
    await page.evaluate(() => {
      window.panelTest.state.response = { ...window.panelTest.state.response, headers: { "content-type": "image/png" } };
    });
    await view.getByRole("button", { name: "Preview", exact: true }).click();
    await view.locator(".binary-image-preview").waitFor({ state: "attached" });
    const imageUrl = await view.locator(".binary-image-preview").getAttribute("src");
    assert.match(imageUrl, /^blob:/);
    await page.evaluate(() => {
      window.panelTest.state.response = { ...window.panelTest.state.response, headers: { "content-type": "application/pdf" } };
    });
    await view.getByRole("button", { name: "Preview", exact: true }).click();
    await view.locator(".binary-pdf-preview").waitFor({ state: "attached" });
    assert.equal(await page.evaluate(url => window.panelTest.revokedUrls.includes(url), imageUrl), true);
    const pdfUrl = await view.locator(".binary-pdf-preview").getAttribute("src");
    await page.evaluate(() => { window.panelTest.state.error = "fixture response failure"; });
    await view.getByText("fixture response failure").waitFor();
    await page.evaluate(() => { window.panelTest.state.response = null; window.panelTest.state.error = null; });
    await view.getByText("Click to send request").waitFor();
    assert.equal(await page.evaluate(url => window.panelTest.revokedUrls.includes(url), pdfUrl), true);
    await page.evaluate(() => window.panelTest.app.unmount());
    assert.deepEqual(errors, []);
  } finally {
    await runtime.dispose();
  }
});

test("settings preserve all sections, themes, languages, shortcut recording and navigation resizing", async () => {
  const runtime = await createWeb();
  const { page } = runtime;
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    const view = await mountPanel(page, "settings");
    const nav = view.locator(".settings-navigation");
    await nav.getByRole("tab").first().waitFor();
    assert.equal(await nav.getByRole("tab").count(), 6);
    const resize = view.getByRole("separator");
    const oldWidth = Number(await resize.getAttribute("aria-valuenow"));
    await resize.focus();
    await resize.press("ArrowRight");
    assert.equal(Number(await resize.getAttribute("aria-valuenow")), oldWidth + 16);
    assert.equal(await page.evaluate(() => localStorage.getItem("carteiro-settings-navigation-width")), String(oldWidth + 16));
    const separator = await resize.boundingBox();
    await page.mouse.move(separator.x + separator.width / 2, separator.y + 30);
    await page.mouse.down();
    await page.mouse.move(separator.x + separator.width / 2 + 40, separator.y + 30);
    await page.mouse.up();
    await waitFor(async () => Number(await resize.getAttribute("aria-valuenow")) === oldWidth + 56, "pointer navigation resize");
    await resize.focus();
    for (let i = 0; i < 30; i++) await resize.press("ArrowLeft");
    assert.equal(Number(await resize.getAttribute("aria-valuenow")), 140);
    for (let i = 0; i < 30; i++) await resize.press("ArrowRight");
    assert.equal(Number(await resize.getAttribute("aria-valuenow")), 360);
    for (const id of ["general", "proxy", "certificates", "appearance", "language", "shortcuts"]) {
      await view.locator(`#settings-tab-${id}`).click();
      await view.locator(`#settings-panel-${id}`).waitFor();
      assert.equal(await view.locator(`#settings-tab-${id}`).getAttribute("aria-selected"), "true");
    }
    await view.locator("#settings-tab-appearance").click();
    const themes = view.locator(".theme-card");
    assert.equal(await themes.count(), 13);
    for (let i = 0; i < 13; i++) {
      await themes.nth(i).click();
      await waitFor(async () => await themes.nth(i).getAttribute("aria-pressed") === "true", "theme selection");
      assert.equal((await page.evaluate(() => window.panelTest.events.at(-1)))[0], "theme");
    }
    await view.locator(".system-theme-card").click();
    assert.deepEqual(await page.evaluate(() => window.panelTest.events.at(-1)), ["theme", "system"]);
    await view.locator("#settings-tab-language").click();
    assert.equal(await view.locator(".language-card").count(), 6);
    for (let i = 0; i < 6; i++) {
      await view.locator(".language-card").nth(i).click();
      await waitFor(async () => await view.locator(".language-card").nth(i).getAttribute("aria-pressed") === "true", "locale selection");
    }
    await page.evaluate(async () => { const { useI18n } = await import("/src/i18n/index.ts"); await useI18n().setLocale("en"); });
    await view.locator("#settings-tab-shortcuts").click();
    await view.locator(".shortcut-platform").first().click();
    const row = view.locator(".shortcut-row").first();
    await row.locator(".shortcut-keys").click();
    await page.keyboard.press("Control+Shift+y");
    await waitFor(async () => await row.locator(".shortcut-keys").innerText().then(text => /Y/i.test(text)), "shortcut recording");
    const recorded = await row.locator(".shortcut-keys").innerText();
    await view.locator("#settings-tab-appearance").click();
    await view.locator("#settings-tab-shortcuts").click();
    assert.equal(await row.locator(".shortcut-keys").innerText(), recorded);
    await row.locator(".shortcut-keys").click();
    await page.keyboard.press("Escape");
    assert.equal(await view.locator(".shortcut-row.recording").count(), 0);
    await row.locator(".shortcut-action.icon").last().click();
    assert.notEqual(await row.locator(".shortcut-keys").innerText(), recorded);
    await row.locator(".shortcut-keys").click();
    await page.keyboard.press("Control+Shift+y");
    const secondRow = view.locator(".shortcut-row").nth(1);
    await secondRow.locator(".shortcut-keys").click();
    await page.keyboard.press("Control+Shift+y");
    await waitFor(async () => await view.locator(".shortcut-row.conflict").count() >= 2, "shortcut conflicts");
    await view.locator(".shortcut-reset").click();
    await waitFor(async () => await view.locator(".shortcut-row.conflict").count() === 0, "reset all shortcuts");
    await row.locator(".shortcut-keys").click();
    await view.locator(".shortcut-platform").nth(1).click();
    assert.equal(await view.locator(".shortcut-row.recording").count(), 0);
    await page.setViewportSize({ width: 520, height: 850 });
    await view.locator(".settings-tab__layout.is-compact").waitFor();
    assert.equal(await view.locator(".settings-navigation__scroll-button").count(), 2);
    await view.locator(".settings-navigation__scroll-button").last().click();
    await waitFor(() => nav.evaluate(el => el.scrollLeft > 0), "compact navigation scrolling");
    await row.locator(".shortcut-keys").click();
    await page.evaluate(() => window.panelTest.app.unmount());
    assert.equal(await page.evaluate(() => !window.dispatchEvent(new KeyboardEvent("keydown", { key: "y", ctrlKey: true, shiftKey: true, cancelable: true }))), false);
    assert.deepEqual(errors, []);
  } finally {
    await runtime.dispose();
  }
});
