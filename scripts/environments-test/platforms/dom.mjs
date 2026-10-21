import assert from "node:assert/strict";
import { waitFor } from "../../about-test/shared.mjs";
import { isWsl } from "../../about-test/platform.mjs";
import { createDOMWorkspaceAdapter } from "../../workspaces-test/platforms/dom.mjs";
import { createNativeMenuIO } from "../../workspaces-test/platforms/native.mjs";
import { bindings, environmentActions } from "../options.mjs";

export function createDOMEnvironmentAdapter(runtime) {
  const common = createDOMWorkspaceAdapter(runtime);
  const native = runtime.page ? undefined : createNativeMenuIO(runtime, "native.menu-environments");
  const execute = (fn, arg) => runtime.page ? runtime.page.evaluate(fn, arg)
    : runtime.command("POST", "/execute/sync", { script: `return (${fn.toString()})(...arguments);`, args: [arg] });
  const adapter = {
    ...common, native,
    hasNativeMenu: common.hasNativeMenu && process.platform !== "win32",
    async snapshot() {
      await common.click("environment-selector-trigger");
      const result = await execute(() => {
        const items = [...document.querySelectorAll("[data-environment-select]")];
        const active = items.find(item => item.getAttribute("aria-pressed") === "true");
        return {
          environments: items.filter(item => item.dataset.environmentSelect).map(item => ({
            id: item.dataset.environmentSelect, name: item.textContent.trim(),
          })),
          activeId: active?.dataset.environmentSelect || "",
          label: document.querySelector("#environment-selector-trigger").textContent.trim(),
        };
      });
      await common.key("Escape");
      return result;
    },
    async header() {
      if (!isWsl()) {
        if (!(await common.read("environment-action-new-environment")).exists) await common.click("environment-menu-trigger");
        await waitFor(async () => (await common.read("environment-action-new-environment")).exists, "Environment AppHeader menu");
        return;
      }
      let clicks = 0;
      try {
        await waitFor(async () => {
          if ((await common.read("environment-action-new-environment")).exists) return true;
          const expanded = await execute(() =>
            document.getElementById("environment-menu-trigger")?.getAttribute("aria-expanded") === "true");
          if (!expanded) {
            await common.click("environment-menu-trigger");
            clicks++;
          }
          return (await common.read("environment-action-new-environment")).exists;
        }, "Environment AppHeader menu", 15_000, 500);
      } catch (cause) {
        const expanded = await execute(() =>
          document.getElementById("environment-menu-trigger")?.getAttribute("aria-expanded") ?? "missing");
        throw new Error(`Environment AppHeader menu did not open after ${clicks} trigger clicks (aria-expanded=${expanded}).`, { cause });
      }
    },
    async dismiss(method) {
      await common.dismiss(method);
      await waitFor(async () => !(await common.read("environment-action-new-environment")).exists, "Environment menu dismissed");
    },
    async menuStates() {
      await adapter.header();
      return Object.fromEntries(await Promise.all(environmentActions.map(async action =>
        [action, await common.read(`environment-action-${action}`)])));
    },
    async act(action, route, environment) {
      if (route === "shortcut") {
        await common.key(bindings[action].replace("mod", process.platform === "darwin" ? "Meta" : "Control")
          .replace("alt", "Alt").replace("shift", "Shift"));
      } else if (route === "native") await native.menuAction(action, environment?.name);
      else {
        await adapter.header();
        await common.click(`environment-action-${action}`);
        if (environment) await common.click(`environment-${action.startsWith("export") ? "export" : "delete"}-${environment.id}`);
      }
    },
    async select(id) {
      await common.click("environment-selector-trigger");
      await common.click(id ? `environment-choice-${id}` : "environment-choice-none");
    },
    async chooseTarget(index) {
      if (runtime.page) await runtime.page.locator("#environment-target").selectOption({ index });
      else {
        await common.click("environment-target");
        await common.key("Home");
        for (let i = 0; i < index; i++) await common.key("ArrowDown");
        await common.key("Enter");
      }
    },
    async variables() {
      if (!(await common.read("environment-sidebar-trigger")).pressed) await common.click("environment-sidebar-trigger");
      return execute(() => [...document.querySelectorAll('[id^="environment-key-"]')].map(input => {
        const id = input.id.slice("environment-key-".length);
        const value = document.getElementById(`environment-value-${id}`);
        return { key: input.value, value: value.value, enabled: input.closest(".var-row").querySelector('input[type="checkbox"]').checked,
          show: value.type !== "password" };
      }));
    },
    async error(id) {
      const result = await common.read(id);
      const color = await execute(id => {
        const el = document.getElementById(id);
        return el ? getComputedStyle(el).color : "";
      }, id);
      return { ...result, color };
    },
    async responsive(width, environments) {
      if (runtime.page) await runtime.page.setViewportSize({ width, height: 900 });
      else await runtime.setWindowRect({ width, height: 850 });
      await adapter.header();
      const layout = await execute(() => {
        const menu = document.querySelector("#environment-action-new-environment").parentElement;
        const rect = menu.getBoundingClientRect();
        return { left: rect.left, right: rect.right, viewport: innerWidth };
      });
      assert.ok(layout.left >= 0 && layout.right <= layout.viewport + 1, JSON.stringify(layout));
      await adapter.dismiss("escape");
      await common.click("environment-selector-trigger");
      const entries = await execute(() => [...document.querySelectorAll("[data-environment-select]")]
        .filter(el => el.dataset.environmentSelect).map(el => {
          const rect = el.getBoundingClientRect();
          return { name: el.textContent.trim(), title: el.title, width: rect.width,
            left: rect.left, right: rect.right, viewport: innerWidth };
        }));
      assert.deepEqual(entries.map(item => item.name), environments.map(item => item.name));
      assert.ok(entries.every(item => item.name === item.title && item.width > 0 &&
        item.left >= 0 && item.right <= item.viewport + 1), JSON.stringify(entries));
      await common.key("Escape");
    },
  };
  return adapter;
}
