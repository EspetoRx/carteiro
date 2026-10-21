import path from "node:path";
import os from "node:os";

export function isWsl({ platform = process.platform, release = os.release(), distroName = process.env.WSL_DISTRO_NAME } = {}) {
  return platform === "linux" && (Boolean(distroName) || /microsoft/iu.test(release));
}

export function linuxDesktopDialogEnvironment(environment = process.env) {
  return { ...environment, GDK_BACKEND: "x11", GTK_USE_PORTAL: "0" };
}

export function linuxDesktopTestEnvironment(directory, environment = process.env) {
  if (!path.isAbsolute(directory)) throw new Error("The Linux test profile directory must be absolute.");
  return {
    ...linuxDesktopDialogEnvironment(environment),
    XDG_DATA_HOME: path.join(directory, "data"),
    XDG_CACHE_HOME: path.join(directory, "cache"),
    XDG_CONFIG_HOME: path.join(directory, "config"),
  };
}

export function desktopAdapterKind(platform) {
  if (!["darwin", "linux", "win32"].includes(platform)) {
    throw new Error(`Unsupported desktop platform: ${platform}`);
  }
  return platform === "darwin" ? "macos" : "webdriver";
}

export function aboutShortcutForPlatform(platform) {
  return platform === "darwin" ? "Meta+Shift+F2" : "Control+Shift+F2";
}

export function desktopTestIncognito(platform) {
  return platform !== "linux";
}

export function isolatedDesktopWindowConfig(window, platform, dataDirectory) {
  return {
    ...window,
    devtools: false,
    incognito: desktopTestIncognito(platform),
    ...(platform === "linux" ? {
      width: Math.min(window.width ?? 1200, 1200),
      ...(dataDirectory ? { dataDirectory } : {}),
    } : {}),
  };
}
