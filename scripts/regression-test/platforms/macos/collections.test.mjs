import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { test } from "node:test";
import { createMacControls } from "../../collections-desktop.mjs";

const exec = promisify(execFile);
const macOnly = { skip: process.platform !== "darwin" };

function controlsWithButtons(buttons) {
  const clicks = [];
  const runtime = {
    async appleScript(script) {
      const records = buttons.map((button, index) => `{${[
        `role:${JSON.stringify(button.role ?? "AXButton")}`,
        `name:${JSON.stringify(button.name ?? "")}`,
        `description:${JSON.stringify(button.description ?? "")}`,
        `position:{${index * 100}, 20}`,
        "size:{80, 30}",
      ].join(", ")}}`).join(", ");
      const { stdout } = await exec("osascript", ["-e", `
        using terms from application "System Events"
          set mockButtons to {${records}}
          ${script
            .replace("entire contents of front window", "mockButtons")
            .replace("set frontmost to true", "")}
        end using terms from
      `], { timeout: 5_000 });
      return stdout.trim();
    },
    async clickAccessibilityElement() { return false; },
    async clickPointer(x, y) { clicks.push({ x, y }); },
  };
  return { ui: createMacControls(runtime, () => {}), clicks };
}

test("macOS collection button matching dereferences exact names and localized descriptions", macOnly, async () => {
  const { ui } = controlsWithButtons([
    { name: "Copy request" },
    { description: "Nova pasta na raiz" },
  ]);
  assert.equal(await ui.hasButton(["Copy request"]), true);
  assert.equal(await ui.hasButton(["New root folder", "Nova pasta na raiz"]), true);
});

test("macOS collection menu waits match every action in one accessibility query", macOnly, async () => {
  const actions = ["Delete request", "Copy request", "Move to...", "Move to folder"];
  const { ui } = controlsWithButtons(actions.map(name => ({ name })));
  await ui.waitButtons(actions.map(name => [name]), "request context-menu actions", 1_000);
});

test("macOS collection presence checks do not accept partial labels or other roles", macOnly, async () => {
  const { ui } = controlsWithButtons([
    { name: "Paste request here" },
    { name: "Delete request", role: "AXStaticText" },
  ]);
  assert.equal(await ui.hasButton(["Paste request"]), false);
  assert.equal(await ui.hasButton(["Delete request"]), false);
  await ui.waitNoButton(["Paste request"]);
});

test("macOS collection pointer fallback ranks exact names and descriptions above partial matches", macOnly, async () => {
  for (const field of ["name", "description"]) {
    const { ui, clicks } = controlsWithButtons([
      { [field]: "Paste request here" },
      { [field]: "Paste request" },
    ]);
    await ui.click(["Paste request"]);
    assert.deepEqual(clicks, [{ x: 140, y: 35 }]);
  }
});

test("collection tab menu dismissal checks the context action, not permanent Close tab buttons", async () => {
  let menuOpen = true;
  const queries = [];
  const ui = createMacControls({
    async hasAccessibilityElement(query) {
      queries.push(query);
      return menuOpen;
    },
    async appleScript() {
      assert.fail("Tab context menu presence must not use a window-wide label lookup.");
    },
  }, () => {});
  await ui.waitTabContextMenu(true);
  menuOpen = false;
  await ui.waitTabContextMenu(false);
  assert.deepEqual(queries, Array.from({ length: 2 }, () => ({
    identifier: "tab-context-close",
    roles: ["AXButton"],
  })));
});
