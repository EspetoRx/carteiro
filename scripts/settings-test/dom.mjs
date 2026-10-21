import assert from "node:assert/strict";
import { waitFor } from "../about-test/shared.mjs";
import { clickWebDriverSelector } from "../about-test/webdriver-interactions.mjs";
import { createLinuxDesktopFileDialogIO } from "../about-test/wsl-file-dialogs.mjs";

export function createDOMSettingsAdapter(runtime) {
  const { page, command } = runtime;
  const applicationErrors = [];
  const onError = error => applicationErrors.push(error.message);
  page?.on("pageerror", onError);
  const elementKey = "element-6066-11e4-a52e-4f735466cecf";
  async function execute(fn, arg) {
    if (page) return page.evaluate(fn, arg);
    return command("POST", "/execute/sync", { script: `return (${fn.toString()})(...arguments);`, args: [arg] });
  }
  async function element(id) {
    const found = await command("POST", "/elements", { using: "css selector", value: `#${id}` });
    assert.equal(found.length, 1, `Expected exactly one #${id}`);
    return found[0][elementKey];
  }
  const adapter = {
    desktop: !page,
    methods: page ? ["header"] : ["header", "native"],
    assertHealthy: () => assert.deepEqual(applicationErrors, [], "No unexpected application runtime errors"),
    dispose: () => page?.off("pageerror", onError),
    async read(id) {
      return execute(id => {
        const el = document.getElementById(id);
        if (!el) return { exists: false };
        const isSelect = el.tagName === "SELECT";
        const selectedOption = isSelect ? el.options[el.selectedIndex] : undefined;
        return {
          exists: true,
          value: isSelect ? selectedOption?.textContent.trim() : el.value,
          ...(isSelect ? { selectedIndex: el.selectedIndex, selectedValue: el.value } : {}),
          text: el.textContent.trim(),
          pressed: el.getAttribute("aria-pressed") === "true" || el.getAttribute("aria-selected") === "true",
          checked: el.getAttribute("aria-checked") === "true" || el.checked === true,
          disabled: el.disabled === true,
          recording: el.classList.contains("recording"),
          conflict: el.classList.contains("conflict"),
        };
      }, id);
    },
    async click(id) {
      if (page) await page.locator(`#${id}`).click();
      else await clickWebDriverSelector(command, `#${id}`);
    },
    async fill(id, text) {
      if (page) {
        await page.locator(`#${id}`).fill(String(text));
        await page.locator(`#${id}`).press("Tab");
      } else {
        const key = await element(id);
        await adapter.click(id);
        await adapter.key("Control+a");
        await adapter.key("Backspace");
        if (String(text)) await command("POST", `/element/${key}/value`, { text: String(text) });
        await adapter.key("Tab");
      }
    },
    async select(id, index) {
      if (page) await page.locator(`#${id}`).selectOption({ index });
      else {
        await adapter.click(id);
        await adapter.key("Home");
        for (let i = 0; i < index; i++) await adapter.key("ArrowDown");
        await adapter.key("Enter");
      }
    },
    async key(key) {
      if (page) return page.keyboard.press(key);
      const values = { Control: "\uE009", Shift: "\uE008", Alt: "\uE00A", Meta: "\uE03D", Tab: "\uE004", Escape: "\uE00C", Home: "\uE011", ArrowDown: "\uE015", Enter: "\uE007", Backspace: "\uE003" };
      const keys = key.split("+").map(part => values[part] ?? part);
      await command("POST", "/actions", { actions: [{ type: "key", id: "settings-keyboard", actions: [
        ...keys.map(value => ({ type: "keyDown", value })),
        ...[...keys].reverse().map(value => ({ type: "keyUp", value })),
      ] }] });
      await command("DELETE", "/actions");
    },
    async open(method) {
      if (method === "native") {
        // This accelerator is owned by the Tauri menu, not a synthetic app event.
        await adapter.key("Control+,");
      } else {
        if (page) await page.locator('button[aria-label="Carteiro application menu"]').click();
        else await clickWebDriverSelector(command, 'button[aria-label="Carteiro application menu"]');
        await adapter.click("settings-open-header");
      }
      await waitFor(async () => (await adapter.read("settings-view")).exists, `Settings opened via ${method}`);
      assert.equal(await execute(() => document.querySelectorAll(".settings-tab").length), 1);
      assert.equal(await execute(() => [...document.querySelectorAll(".tab-item .tab-method-badge")]
        .filter(el => el.textContent.trim() === "SET").length), 1, "Settings tab is reused, not duplicated");
    },
    async chooseFile(id, file) {
      if (!page && process.platform === "linux") {
        return createLinuxDesktopFileDialogIO(runtime).fileDialog(() => adapter.click(id), "open", file);
      }
      if (!page) throw new Error("Settings certificate OS pickers require native file-dialog automation, which is currently supported on Linux and macOS only.");
      // Exercise the conventional browser file input without mocking application IO.
      const original = await page.evaluate(() => {
        const supported = !!window.showOpenFilePicker;
        window.__settingsOriginalOpenPicker = window.showOpenFilePicker;
        window.showOpenFilePicker = undefined;
        return supported;
      });
      try {
        const chooser = page.waitForEvent("filechooser");
        await adapter.click(id);
        const picker = await chooser;
        assert.equal(picker.isMultiple(), id === "settings-ca-add", "CA allows multiple files; client/key allow one");
        const accepted = await page.locator('input[type="file"]').getAttribute("accept");
        assert.ok(accepted.split(",").includes(id === "settings-key-choose" ? ".key" : ".pem"), "Certificate picker keeps the expected extension filter");
        if (file) await picker.setFiles([file]);
        else {
          await page.locator('input[type="file"]').evaluate(el => el.dispatchEvent(new Event("cancel")));
        }
      } finally {
        await page.evaluate(supported => {
          if (supported) window.showOpenFilePicker = window.__settingsOriginalOpenPicker;
          delete window.__settingsOriginalOpenPicker;
        }, original);
      }
    },
    async storage() {
      return execute(() => ({
        settings: JSON.parse(localStorage.getItem("carteiro-request-settings") || "null"),
        theme: localStorage.getItem("carteiro-theme"),
        locale: localStorage.getItem("carteiro-locale"),
        shortcuts: JSON.parse(localStorage.getItem("carteiro-shortcuts") || "{}"),
        lang: document.documentElement.lang,
        themeName: document.documentElement.dataset.themeName,
        scheme: document.documentElement.dataset.theme,
        background: getComputedStyle(document.documentElement).getPropertyValue("--bg-color").trim(),
      }));
    },
    async reload() {
      if (page) await page.reload();
      else await command("POST", "/refresh", {});
      await waitFor(async () => {
        if (page) return await page.locator('button[aria-label="Carteiro application menu"]').count() === 1;
        return execute(() => !!document.querySelector('button[aria-label="Carteiro application menu"]'));
      }, "application reload");
      await adapter.open("header");
    },
  };
  return adapter;
}
