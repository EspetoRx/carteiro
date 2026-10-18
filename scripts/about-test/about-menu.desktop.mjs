import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const appBundleId = "com.lucascarvalho.carteiro";
const appProcessName = "carteiro";
const appPath = process.env.CARTEIRO_DESKTOP_APP;
const keepOpen = process.argv.includes("--keep-open");

if (process.platform !== "darwin") {
  throw new Error("The desktop About-menu test requires macOS and AppleScript.");
}

let devProcess;
let launchedApplication = false;

function runAppleScript(source) {
  const result = spawnSync("osascript", ["-e", source], {
    cwd: projectRoot,
    encoding: "utf8",
    timeout: 120_000,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    if (result.stderr.includes("(-1719)")) {
      throw new Error(
        "macOS denied Accessibility control. Enable it for the terminal app in System Settings > Privacy & Security > Accessibility, then rerun the test."
      );
    }
    throw new Error(result.stderr.trim() || "AppleScript failed.");
  }
  return result.stdout.trim();
}

function stopDevProcess() {
  if (!devProcess?.pid || devProcess.exitCode !== null) return;
  try {
    process.kill(-devProcess.pid, "SIGTERM");
  } catch (error) {
    if (error.code !== "ESRCH") throw error;
  }
}

try {
  if (appPath) {
    const openResult = spawnSync("open", ["-a", path.resolve(appPath)], {
      cwd: projectRoot,
      encoding: "utf8",
    });
    if (openResult.error) throw openResult.error;
    if (openResult.status !== 0) {
      throw new Error(openResult.stderr.trim() || "Unable to open the app bundle.");
    }
  } else {
    devProcess = spawn(path.join(projectRoot, "node_modules", ".bin", "tauri"), ["dev"], {
      cwd: projectRoot,
      detached: true,
      stdio: "inherit",
    });
    devProcess.on("error", (error) => {
      console.error("Unable to start Tauri development mode:", error);
    });
    launchedApplication = true;
  }

  const automation = `
    set appBundleId to "${appBundleId}"
    set appProcessName to "${appProcessName}"
    tell application "System Events"
      repeat with attempt from 1 to 90
        set appProcesses to (application processes whose bundle identifier is appBundleId)
        if (count of appProcesses) is 0 then
          set appProcesses to (application processes whose name is appProcessName)
        end if
        if (count of appProcesses) > 0 then exit repeat
        delay 1
      end repeat
      if (count of appProcesses) is 0 then
        error "Carteiro did not start within 90 seconds."
      end if

      set appProcess to first item of appProcesses
      set frontmost of appProcess to true
      delay 3
      click menu bar item "Carteiro" of menu bar 1 of appProcess
      delay 0.3
        set aboutItemTitles to {"About Carteiro", "Sobre o Carteiro", "À propos de Carteiro", "Acerca de Carteiro", "Carteiro について", "关于 Carteiro"}
        set aboutItemClicked to false
        repeat with itemTitle in aboutItemTitles
          try
            click menu item (itemTitle as text) of menu 1 of menu bar item "Carteiro" of menu bar 1 of appProcess
            set aboutItemClicked to true
            exit repeat
          end try
        end repeat
        if not aboutItemClicked then error "Could not find the localized About Carteiro menu item."

        set aboutVisible to false
      repeat with attempt from 1 to 15
        tell appProcess
          try
            set visibleElements to entire contents of front window
            repeat with uiElement in visibleElements
              try
                if (name of uiElement as text) contains "About Carteiro" then set aboutVisible to true
              end try
              try
                if (value of uiElement as text) contains "About Carteiro" then set aboutVisible to true
              end try
              if aboutVisible then exit repeat
            end repeat
          end try
        end tell
        if aboutVisible then exit repeat
        delay 1
      end repeat
      if not aboutVisible then error "The About Carteiro dialog did not appear."
      return "PASS: opened Carteiro > About Carteiro and confirmed the dialog is visible."
    end tell
  `;

  console.log(runAppleScript(automation));
  } finally {
    if (launchedApplication && !keepOpen) {
      try {
        runAppleScript(
          `tell application "System Events" to tell process "${appProcessName}" to keystroke "q" using {command down}`
        );
      } catch (error) {
        console.warn("Unable to close the desktop app after the test:", error.message);
      }
      try {
        stopDevProcess();
      } catch (error) {
      console.warn("Unable to stop the Tauri development process:", error.message);
    }
  }
}
