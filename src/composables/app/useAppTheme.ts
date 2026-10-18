// src/composables/app/useAppTheme.ts
import { ref, onMounted, onUnmounted } from "vue";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  getThemeColorScheme,
  isThemeMode,
  type ThemeColorScheme,
  type ThemeId,
  type ThemeMode,
} from "../../utils/settings/themes";

export type { ThemeMode } from "../../utils/settings/themes";

export function useAppTheme() {
  const themeMode = ref<ThemeMode>("system");
  let systemThemeMedia: MediaQueryList | undefined;

  async function syncWindowBackground(theme: ThemeColorScheme) {
    if (!isTauri()) return;

    try {
      await getCurrentWindow().setBackgroundColor(
        theme === "light" ? [244, 246, 248, 0] : [30, 30, 30, 0],
      );
    } catch (error) {
      console.error(
        "Unable to synchronize the application window background.",
        error,
      );
    }
  }

  function applyTheme() {
    const prefersLight = systemThemeMedia?.matches ?? false;
    const selectedTheme: ThemeId =
      themeMode.value === "system"
        ? prefersLight
          ? "light-default"
          : "dark-default"
        : themeMode.value;
    const colorScheme = getThemeColorScheme(selectedTheme);
    document.documentElement.dataset.theme = colorScheme;
    document.documentElement.dataset.themeName = selectedTheme;
    void syncWindowBackground(colorScheme);
  }

  function setTheme(mode: ThemeMode) {
    themeMode.value = mode;
    localStorage.setItem("carteiro-theme", mode);
    applyTheme();
  }

  function handleSystemThemeChange() {
    if (themeMode.value === "system") applyTheme();
  }

  onMounted(() => {
    const storedTheme = localStorage.getItem("carteiro-theme");
    if (storedTheme === "dark") {
      themeMode.value = "dark-default";
    } else if (storedTheme === "light") {
      themeMode.value = "light-default";
    } else if (isThemeMode(storedTheme)) {
      themeMode.value = storedTheme;
    }
    systemThemeMedia = window.matchMedia("(prefers-color-scheme: light)");
    systemThemeMedia.addEventListener("change", handleSystemThemeChange);
    applyTheme();
  });

  onUnmounted(() => {
    systemThemeMedia?.removeEventListener("change", handleSystemThemeChange);
  });

  return {
    themeMode,
    setTheme,
  };
}
