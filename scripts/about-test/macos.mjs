import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { backdropPoint, start, stop, waitFor } from "./shared.mjs";
import {
  accessibilityIdentifiersScript,
  accessibilityNamesScript,
  findAccessibilityElementScript,
  parseAccessibilityElement,
  parseAccessibilityIdentifiers,
  parseAccessibilityNames,
} from "./accessibility.mjs";

const exec = promisify(execFile);

export const macTimeouts = Object.freeze({
  ui: 5_000,
  script: 8_000,
  startup: 15_000,
});

export function pointerClickScript(x, y, button = "left") {
  const [down, up, buttonIndex] = button === "right" ? [3, 4, 1] : [1, 2, 0];
  return `
    ObjC.import("CoreGraphics");
    ObjC.import("Foundation");
    const point = {x: ${x}, y: ${y}};
    $.CGEventPost(0, $.CGEventCreateMouseEvent(null, 5, point, 0));
    $.NSThread.sleepForTimeInterval(0.1);
    const mouseDown = $.CGEventCreateMouseEvent(null, ${down}, point, ${buttonIndex});
    const mouseUp = $.CGEventCreateMouseEvent(null, ${up}, point, ${buttonIndex});
    $.CGEventSetIntegerValueField(mouseDown, $.kCGMouseEventClickState, 1);
    $.CGEventSetIntegerValueField(mouseUp, $.kCGMouseEventClickState, 1);
    $.CGEventPost(0, mouseDown);
    $.NSThread.sleepForTimeInterval(0.05);
    $.CGEventPost(0, mouseUp);
    "clicked";
  `;
}

export async function activateMacCollections(runtime) {
  await waitForAccessibility(async () => (await runtime.appleScript(`
    set uiElements to entire contents of front window
    repeat with uiElement in uiElements
      -- WebKit exposes aria-pressed buttons as AXCheckBox on macOS.
      if role of uiElement is in {"AXButton", "AXCheckBox"} then
        set elementId to ""
        try
          set elementId to value of attribute "AXDOMIdentifier" of uiElement
        on error errorText number errorNumber
          if errorNumber is not -25205 and errorNumber is not -1728 then error errorText number errorNumber
        end try
        if elementId is "sidebar-collections-toggle" then
          if role of uiElement is "AXCheckBox" then
            if (value of uiElement as text) is "1" then return "ready"
          end if
          set frontmost to true
          perform action "AXPress" of uiElement
          return "ready"
        end if
      end if
    end repeat
    return "missing"
  `)) === "ready", "Collections sidebar icon");
}

export async function waitForAccessibility(check, description, timeout = macTimeouts.ui) {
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
      `], { timeout: macTimeouts.script });
      return stdout.trim();
    } catch (error) {
      if (error.stderr?.includes("(-1719)") &&
          !/invalid index|índice inválido/i.test(error.stderr)) {
        throw new Error("Enable Accessibility for your terminal/IDE in System Settings > Privacy & Security > Accessibility.", { cause: error });
      }
      throw error;
    }
  }

  async function findAccessibilityElement(query) {
    return parseAccessibilityElement(await appleScript(findAccessibilityElementScript(query)));
  }

  async function hasAccessibilityElement(query) {
    return (await appleScript(findAccessibilityElementScript(query, "exists"))) === "true";
  }

  async function clickAccessibilityElement(query) {
    const result = await appleScript(findAccessibilityElementScript(query, "press"));
    if (result === "missing") return false;
    if (result === "disabled") return false;
    if (result !== "pressed") throw new Error(`Unexpected accessibility action result: ${result}`);
    return true;
  }

  async function accessibilityIdentifiers(identifiers, roles = ["AXButton", "AXTextField", "AXTextArea"]) {
    return parseAccessibilityIdentifiers(await appleScript(
      accessibilityIdentifiersScript(identifiers, roles),
    ));
  }

  async function accessibilityNames(names, roles, contains = false) {
    return parseAccessibilityNames(await appleScript(
      accessibilityNamesScript(names, roles, contains),
    ));
  }

  async function jxa(source) {
    const { stdout } = await exec("osascript", ["-l", "JavaScript", "-e", source], { timeout: macTimeouts.script });
    return stdout.trim();
  }

  async function movePointer(x, y) {
    await jxa(`
      ObjC.import("CoreGraphics");
      const event = $.CGEventCreateMouseEvent(null, 5, {x: ${x}, y: ${y}}, 0);
      $.CGEventPost(0, event);
      $.NSThread.sleepForTimeInterval(0.1);
      "moved";
    `);
  }

  async function clickPointer(x, y, button = "left") {
    await jxa(pointerClickScript(x, y, button));
  }

  async function pressKey(keyCode) {
    await jxa(`
      ObjC.import("CoreGraphics");
      const down = $.CGEventCreateKeyboardEvent(null, ${keyCode}, true);
      const up = $.CGEventCreateKeyboardEvent(null, ${keyCode}, false);
      $.CGEventPost(0, down);
      $.CGEventPost(0, up);
      "pressed";
    `);
  }

  async function dragPointer(startX, startY, endX, endY) {
    await jxa(`
      ObjC.import("CoreGraphics");
      ObjC.import("Foundation");
      const post = (type, x, y) => {
        const event = $.CGEventCreateMouseEvent(null, type, {x, y}, 0);
        if (type === 6) $.CGEventSetFlags(event, $.kCGEventFlagMaskLeftMouse);
        $.CGEventPost(0, event);
      };
      post(1, ${startX}, ${startY});
      $.NSThread.sleepForTimeInterval(0.15);
      for (let step = 1; step <= 12; step++) {
        const x = ${startX} + (${endX} - ${startX}) * step / 12;
        const y = ${startY} + (${endY} - ${startY}) * step / 12;
        post(6, x, y);
        $.NSThread.sleepForTimeInterval(0.04);
      }
      post(2, ${endX}, ${endY});
      "dragged";
    `);
  }

  async function windowRect() {
    const position = (await appleScript("return position of front window")).split(",").map(Number);
    const size = (await appleScript("return size of front window")).split(",").map(Number);
    if (position.length !== 2 || size.length !== 2 || ![...position, ...size].every(Number.isFinite)) {
      throw new Error(`Invalid desktop window geometry: ${position} / ${size}`);
    }
    return { x: position[0], y: position[1], width: size[0], height: size[1] };
  }

  async function selectorBounds(fragment) {
    const escaped = fragment.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
    const output = await appleScript(`
      set uiElements to entire contents of front window
      set boundsList to ""
      repeat with uiElement in uiElements
        if role of uiElement is "AXButton" then
          try
            if (name of uiElement as text) contains "${escaped}" then
              set itemPosition to position of uiElement
              set itemSize to size of uiElement
              set boundsList to boundsList & (item 1 of itemPosition as text) & "," & (item 2 of itemPosition as text) & "," & (item 1 of itemSize as text) & "," & (item 2 of itemSize as text) & linefeed
            end if
          end try
        end if
      end repeat
      return boundsList
    `);
    return output.split("\n").filter(Boolean).map(line => {
      const [x, y, width, height] = line.split(",").map(Number);
      if (![x, y, width, height].every(Number.isFinite)) {
        throw new Error(`Invalid selector accessibility bounds: ${line}`);
      }
      return { x, y, width, height };
    });
  }

  async function setWindowRect(rect) {
    await appleScript(`
      set position of front window to {${Math.round(rect.x)}, ${Math.round(rect.y)}}
      set size of front window to {${Math.round(rect.width)}, ${Math.round(rect.height)}}
    `);
    await waitFor(async () => {
      const current = await windowRect();
      return Math.abs(current.x - rect.x) <= 2 &&
        Math.abs(current.y - rect.y) <= 2 &&
        Math.abs(current.width - rect.width) <= 2 &&
        Math.abs(current.height - rect.height) <= 2;
    }, `desktop window to resize to ${rect.width}x${rect.height}`);
  }

  async function windowAreaPoint(area, origin) {
    if (area === "region") {
      const buttons = await appleScript(`
        set uiElements to entire contents of front window
        set boundsList to ""
        repeat with uiElement in uiElements
          if role of uiElement is "AXButton" then
            try
              set elementPosition to position of uiElement
              set elementSize to size of uiElement
              set elementName to name of uiElement as text
              set boundsList to boundsList & elementName & "|" & (item 1 of elementPosition as text) & "," & (item 2 of elementPosition as text) & "," & (item 1 of elementSize as text) & "," & (item 2 of elementSize as text) & linefeed
            end try
          end if
        end repeat
        return boundsList
      `);
      const headerButtons = buttons.split("\n").flatMap(line => {
        const [name, rawBounds] = line.split("|");
        const bounds = rawBounds?.split(",").map(Number);
        if (!name || bounds?.length !== 4 || !bounds.every(Number.isFinite)) return [];
        const [x, y, width, height] = bounds;
        if (width <= 0 || height <= 0 || y < origin.y || y > origin.y + 44) return [];
        return [{ name, x, y, width, height }];
      }).sort((left, right) => left.x - right.x);
      const gaps = headerButtons.slice(1).map((right, index) => {
        const left = headerButtons[index];
        return { left, right, width: right.x - (left.x + left.width) };
      }).filter(gap => gap.width >= 12);
      gaps.sort((left, right) => right.width - left.width);
      const gap = gaps[0];
      if (!gap) throw new Error("The macOS titlebar drag region could not be located from accessibility bounds.");
      return { x: gap.left.x + gap.left.width + gap.width / 2, y: origin.y + 22 };
    }
    const bounds = (await appleScript(`
      set uiElements to entire contents of front window
      repeat with uiElement in uiElements
        if role of uiElement is "AXButton" and name of uiElement contains "Carteiro" then
          set elementPosition to position of uiElement
          set elementSize to size of uiElement
          return (item 1 of elementPosition as text) & "," & (item 2 of elementPosition as text) & "," & (item 1 of elementSize as text) & "," & (item 2 of elementSize as text)
        end if
      end repeat
      error "The Carteiro menu button bounds were not found."
    `)).split(",").map(Number);
    if (bounds.length !== 4 || !bounds.every(Number.isFinite)) {
      throw new Error(`Invalid Carteiro menu button bounds: ${bounds}`);
    }
    return { x: bounds[0] + bounds[2] / 2, y: bounds[1] + bounds[3] / 2 };
  }

  async function screenRect() {
    const value = await jxa(`
      ObjC.import("AppKit");
      const screen = $.NSScreen.mainScreen;
      const frame = screen.frame;
      const visible = screen.visibleFrame;
      JSON.stringify({
        x: Number(visible.origin.x - frame.origin.x),
        y: Number(frame.origin.y + frame.size.height - visible.origin.y - visible.size.height),
        width: Number(visible.size.width),
        height: Number(visible.size.height),
      });
    `);
    return JSON.parse(value);
  }

  async function cursorState(area) {
    const css = await readFile(new URL("../../src/styles/app/app-header.css", import.meta.url), "utf8");
    const regionCursor = /\.titlebar-drag-region\s*\{[^}]*cursor:\s*move/s.test(css);
    const brandCursor = /\.brand-menu-trigger\.brand-menu-dragging\s*\{[^}]*cursor:\s*move/s.test(css);
    if (!regionCursor || !brandCursor) throw new Error("The header drag cursor is not configured as move.");
    return { cursor: "move", dragging: area === "brand" };
  }

  async function dragWindow(area, dx, dy, holdMs = 100) {
    await appleScript("set frontmost to true");
    const origin = await windowRect();
    const { x, y } = await windowAreaPoint(area, origin);
    const drag = await jxa(`
      ObjC.import("CoreGraphics");
      ObjC.import("Foundation");
      const post = (type, x, y) => {
        const event = $.CGEventCreateMouseEvent(null, type, {x, y}, 0);
        if (type === 6) $.CGEventSetFlags(event, $.kCGEventFlagMaskLeftMouse);
        $.CGEventPost(0, event);
      };
      post(1, ${x}, ${y});
      $.NSThread.sleepForTimeInterval(${holdMs / 1000});
      post(6, ${x + dx}, ${y + dy});
      $.NSThread.sleepForTimeInterval(0.2);
      post(2, ${x + dx}, ${y + dy});
      $.NSThread.sleepForTimeInterval(0.25);
      "dragged";
    `);
    if (drag !== "dragged") throw new Error("Unable to drag the desktop window.");
    return cursorState(area);
  }

  async function doubleClickWindowArea(area) {
    await appleScript("set frontmost to true");
    const origin = await windowRect();
    const { x, y } = await windowAreaPoint(area, origin);
    await jxa(`
      ObjC.import("CoreGraphics");
      ObjC.import("Foundation");
      const click = (x, y, count) => {
        const down = $.CGEventCreateMouseEvent(null, 1, {x, y}, 0);
        $.CGEventSetIntegerValueField(down, 1, count);
        $.CGEventPost(0, down);
        $.CGEventPost(0, $.CGEventCreateMouseEvent(null, 2, {x, y}, 0));
      };
      click(${x}, ${y}, 1);
      $.NSThread.sleepForTimeInterval(0.12);
      click(${x}, ${y}, 2);
    `);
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
      ], { timeout: macTimeouts.script });
      return Number(stdout.trim()) > 0;
    }, "Carteiro desktop process", macTimeouts.startup);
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
    `)) === "ready", "desktop app header and loading screen dismissal", macTimeouts.startup);

    return {
      appleScript,
      findAccessibilityElement,
      hasAccessibilityElement,
      clickAccessibilityElement,
      accessibilityIdentifiers,
      accessibilityNames,
      clickButton,
      movePointer,
      clickPointer,
      pressKey,
      dragPointer,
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
          `], { timeout: macTimeouts.script });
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
          set appMenu to menu bar item 2 of menu bar 1
          click appMenu
          set menuItems to entire contents of menu 1 of appMenu
          repeat with menuItem in menuItems
            if role of menuItem is "AXMenuItem" then
              set itemName to name of menuItem as text
              if itemName is "Quit" or itemName starts with "Quit " or itemName starts with "Quitter " or itemName starts with "Salir de " or itemName starts with "Sair do " or itemName starts with "退出 " or itemName ends with " を終了" then
                click menuItem
                return "clicked " & itemName
              end if
            end if
          end repeat
          error "The native Quit Carteiro menu item was not found."
        `);
      },
      windowRect,
      selectorBounds,
      setWindowRect,
      screenRect,
      cursorState,
      dragWindow,
      doubleClickWindowArea,
      async clickWindowControl(name) {
        const accessibleName = await this.windowControlLabel(name);
        if (!accessibleName) throw new Error(`Window control not found: ${name}`);
        await clickButton(`name of uiElement is "${accessibleName}"`);
      },
      async exitNativeFullScreen() {
        await appleScript("set frontmost to true");
        // The native traffic-light controls appear at the top edge in macOS full screen.
        await jxa(`
          ObjC.import("CoreGraphics");
          const click = (type) => $.CGEventPost(0, $.CGEventCreateMouseEvent(null, type, {x: 65, y: 19}, 0));
          click(1);
          click(2);
        `);
      },
      async windowControlLabel(name) {
        await appleScript("set frontmost to true");
        const value = await appleScript(`
          set uiElements to entire contents of front window
          repeat with uiElement in uiElements
            if role of uiElement is "AXButton" and ((name of uiElement as text) contains "${name === "maximize" ? "full screen" : name}") then return name of uiElement as text
          end repeat
          return ""
        `);
        return value;
      },
      async assertMinimized() {
        await waitForAccessibility(async () =>
          (await appleScript('return value of attribute "AXMinimized" of window 1')) === "true",
        "desktop window to become minimized");
      },
      async restoreMinimized() {
        await appleScript('set value of attribute "AXMinimized" of window 1 to false\nset frontmost to true');
      },
      async assertWindowClosed() {
        await waitFor(async () =>
          Number(await appleScript("return count of windows")) === 0,
        "desktop window to close", macTimeouts.ui);
      },
      async assertQuit() {
        await waitFor(async () => app.child.exitCode !== null || app.child.signalCode !== null, "Carteiro desktop process to quit", macTimeouts.ui);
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
