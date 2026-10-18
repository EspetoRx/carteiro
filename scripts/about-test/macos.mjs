import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { copyFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { backdropPoint, start, stop, waitFor } from "./shared.mjs";

const exec = promisify(execFile);

export async function waitForAccessibility(check, description, timeout = 15_000) {
  let staleReference;
  try {
    await waitFor(async () => {
      try {
        return await check();
      } catch (error) {
        const staleIndex = error.stderr?.includes("(-1719)") &&
          /invalid index|índice inválido/i.test(error.stderr);
        const staleProperty = error.stderr?.includes("(-1700)") &&
          /(?:name|value) of/.test(error.stderr) && error.stderr.includes('application "System Events"');
        if (!error.stderr?.includes("(-1728)") && !staleIndex && !staleProperty) throw error;
        if (!staleReference) {
          console.warn(`[desktop] Accessibility tree changed while checking ${description}; retrying.`);
        }
        staleReference = error;
        return false;
      }
    }, description, timeout);
  } catch (error) {
    if (staleReference && error.message === `Timed out waiting for ${description}.`) {
      throw new Error(error.message, { cause: staleReference });
    }
    throw error;
  }
}

export async function createMacDesktop(binary) {
  // System Events re-serializes AX references by process name, even when queried by PID.
  const directory = await mkdtemp(path.join(tmpdir(), "carteiro-desktop-test-"));
  const executable = path.join(directory, path.basename(directory));
  let app;
  async function dispose() {
    try { await stop(app); }
    finally { await rm(directory, { recursive: true, force: true }); }
  }

  async function appleScript(body) {
    try {
      const { stdout } = await exec("osascript", ["-e", `
        tell application "System Events"
          set appProcessId to id of first application process whose unix id is ${app.child.pid}
          tell application process id appProcessId
            ${body}
          end tell
        end tell
      `], { timeout: 20_000 });
      return stdout.trim();
    } catch (error) {
      if (error.stderr?.includes("(-1719)") &&
          !/invalid index|índice inválido/i.test(error.stderr)) {
        throw new Error("Enable Accessibility for your terminal/IDE in System Settings > Privacy & Security > Accessibility.", { cause: error });
      }
      throw error;
    }
  }

  async function clickButton(condition) {
    await appleScript(`
      set frontmost to true
      set uiElements to entire contents of front window
      repeat with uiElement in uiElements
        if role of uiElement is "AXButton" then
          if ${condition.replaceAll(/\s*\n\s*/g, " ")} then
            click uiElement
            return "clicked"
          end if
        end if
      end repeat
      error "The requested app-header/modal button was not found."
    `);
  }

  async function dialogVisible() {
    return (await appleScript(`
      set uiElements to entire contents of front window
      repeat with uiElement in uiElements
        if role of uiElement is "AXGroup" and subrole of uiElement is "AXApplicationDialog" and name of uiElement is "About Carteiro" then return "visible"
      end repeat
      return "hidden"
    `)) === "visible";
  }

  try {
    await copyFile(binary, executable);
    app = start(executable, []);
    await waitFor(async () => {
      const { stdout } = await exec("osascript", ["-e",
        `tell application "System Events" to count (application processes whose unix id is ${app.child.pid})`,
      ]);
      return Number(stdout.trim()) > 0;
    }, "Carteiro desktop process", 30_000);
    await appleScript("set frontmost to true");
    await waitForAccessibility(async () => (await appleScript(`
      if (count of windows) is 0 then return "loading"
      set webRoot to UI element 1 of scroll area 1 of group 1 of group 1 of front window
      if exists group "Carteiro loading dialog" of webRoot then return "loading"
      set uiElements to entire contents of front window
      repeat with uiElement in uiElements
        if role of uiElement is "AXButton" and name of uiElement is "Carteiro application menu" then return "ready"
      end repeat
      return "loading"
    `)) === "ready", "desktop app header and loading screen dismissal", 30_000);

    return {
      appleScript,
      clickButton,
      async click(name) {
        if (name === "menu") {
          await clickButton('name of uiElement is "Carteiro application menu"');
        } else if (name === "about") {
          await clickButton(`(name of uiElement as text) starts with "About Carteiro" or
            (name of uiElement as text) starts with "Sobre o Carteiro" or
            (name of uiElement as text) starts with "À propos de Carteiro" or
            (name of uiElement as text) starts with "Acerca de Carteiro" or
            (name of uiElement as text) starts with "Carteiro について" or
            (name of uiElement as text) starts with "关于 Carteiro"`);
        } else if (name === "close") {
          await clickButton('name of uiElement is "Close"');
        } else if (name === "x") {
          // Select the button belonging to the About dialog, not other close controls.
          await appleScript(`
            set uiElements to entire contents of front window
            set insideAbout to false
            repeat with uiElement in uiElements
              if role of uiElement is "AXHeading" and name of uiElement is "About Carteiro" then set insideAbout to true
              if insideAbout and role of uiElement is "AXButton" then
                click uiElement
                return "clicked"
              end if
            end repeat
            error "About dialog X button was not found."
          `);
        } else {
          const origin = await appleScript(`
            set frontmost to true
            return position of front window
          `);
          const coordinates = origin.split(",").map(Number);
          if (coordinates.length !== 2 || !coordinates.every(Number.isFinite)) {
            throw new Error(`Invalid window coordinates: ${origin}`);
          }
          const [x, y] = coordinates;
          // AXPress has no action on the overlay; send a real pointer click instead.
          await exec("osascript", ["-l", "JavaScript", "-e", `
            ObjC.import("CoreGraphics");
            const point = {x: ${x + backdropPoint.x}, y: ${y + backdropPoint.y}};
            $.CGEventPost(0, $.CGEventCreateMouseEvent(null, 1, point, 0));
            $.CGEventPost(0, $.CGEventCreateMouseEvent(null, 2, point, 0));
          `], { timeout: 20_000 });
        }
      },
      async shortcut() {
        await appleScript(`
          set frontmost to true
          key code 120 using {command down, shift down}
        `);
      },
      async quit(method) {
        if (method === "shortcut") {
          await appleScript("set frontmost to true\nkey code 12 using {command down}");
          return;
        }
        await appleScript(`
          set frontmost to true
          click menu bar item "Carteiro" of menu bar 1
          set menuItems to entire contents of menu 1 of menu bar item "Carteiro" of menu bar 1
          repeat with menuItem in menuItems
            if role of menuItem is "AXMenuItem" then
              set itemName to name of menuItem as text
              if itemName is "Quit Carteiro" or itemName is "Quitter Carteiro" or itemName is "Salir de Carteiro" or itemName is "Sair do Carteiro" or itemName is "退出 Carteiro" or itemName is "Carteiro を終了" then
                click menuItem
                return "clicked " & itemName
              end if
            end if
          end repeat
          error "The native Quit Carteiro menu item was not found."
        `);
      },
      async assertQuit() {
        await waitFor(async () => app.child.exitCode !== null || app.child.signalCode !== null, "Carteiro desktop process to quit", 15_000);
        const result = await app.exited;
        if (result.code !== 0) {
          throw new Error(`Carteiro exited unexpectedly (${result.signal ?? result.code}).`);
        }
      },
      async assertOpen() {
        await waitForAccessibility(dialogVisible, "About dialog to appear in the accessibility tree");
      },
      async assertClosed() {
        await waitForAccessibility(async () => !(await dialogVisible()), "About dialog to disappear from the accessibility tree");
      },
      dispose,
    };
  } catch (error) {
    await dispose();
    throw error;
  }
}
