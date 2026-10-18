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
    incognito: desktopTestIncognito(platform),
    ...(platform === "linux" ? {
      width: Math.min(window.width ?? 1200, 1200),
      ...(dataDirectory ? { dataDirectory } : {}),
    } : {}),
  };
}
