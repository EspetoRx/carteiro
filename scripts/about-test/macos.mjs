import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { backdropPoint, start, stop, waitFor } from "./shared.mjs";

const exec = promisify(execFile);

export async function waitForAccessibility(check, description, timeout = 15_000) {
  let staleReference;
  try {
    await waitFor(async () => {
      try {
        return await check();
      } catch (error) {
        if (!error.stderr?.includes("(-1728)")) throw error;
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
  // Match our own PID, never an unrelated Carteiro instance.
  const app = start(binary, []);

  async function appleScript(body) {
    try {
      const { stdout } = await exec("osascript", ["-e", `
        tell application "System Events"
          set appProcess to first application process whose unix id is ${app.child.pid}
          tell appProcess
            ${body}
          end tell
        end tell
      `], { timeout: 20_000 });
      return stdout.trim();
    } catch (error) {
      if (error.stderr?.includes("(-1719)")) {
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
    await waitFor(async () => {
      const { stdout } = await exec("osascript", ["-e",
        `tell application "System Events" to count (application processes whose unix id is ${app.child.pid})`,
      ]);
      return Number(stdout.trim()) > 0;
    }, "Carteiro desktop process", 30_000);
    await appleScript("set frontmost to true");
    await waitForAccessibility(async () => (await appleScript(`
      if (count of windows) is 0 then return "loading"
      set uiElements to entire contents of front window
      set headerReady to false
      set loadingVisible to false
      repeat with uiElement in uiElements
        if role of uiElement is "AXButton" and name of uiElement is "Carteiro application menu" then set headerReady to true
        if name of uiElement is "Carteiro loading dialog" then set loadingVisible to true
      end repeat
      if headerReady and not loadingVisible then return "ready"
      return "loading"
    `)) === "ready", "desktop app header and loading screen dismissal", 30_000);

    return {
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
      async assertOpen() {
        await waitForAccessibility(dialogVisible, "About dialog to appear in the accessibility tree");
      },
      async assertClosed() {
        await waitForAccessibility(async () => !(await dialogVisible()), "About dialog to disappear from the accessibility tree");
      },
      async dispose() { await stop(app); },
    };
  } catch (error) {
    await stop(app);
    throw error;
  }
}
