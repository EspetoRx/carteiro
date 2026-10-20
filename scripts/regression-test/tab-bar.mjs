import { exerciseMacDesktopTabBar } from "./platforms/macos/tab-bar.mjs";
import { exerciseWebDriverTabBar } from "./platforms/webdriver/tab-bar.mjs";

export async function exerciseTabBarRegression(runtime, log = console.log) {
  if (runtime.appleScript) return exerciseMacDesktopTabBar(runtime, log);
  if (runtime.command) return exerciseWebDriverTabBar(runtime, log);
  throw new Error("TabBar regression requires a desktop runtime.");
}
