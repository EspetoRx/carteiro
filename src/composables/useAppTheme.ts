// src/composables/useAppTheme.ts
import { ref, onMounted, onUnmounted } from "vue";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

export type ThemeMode = "dark" | "light" | "system";

export function useAppTheme() {
  const themeMode = ref<ThemeMode>("system");
  let systemThemeMedia: MediaQueryList | undefined;

  async function syncWindowBackground(theme: "dark" | "light") {
    if (!isTauri()) return;

    try {
      await getCurrentWindow().setBackgroundColor(
        theme === "light" ? [244, 246, 248, 255] : [30, 30, 30, 255],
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
    const theme =
      themeMode.value === "system"
        ? prefersLight
          ? "light"
          : "dark"
        : themeMode.value;
    document.documentElement.dataset.theme = theme;
    void syncWindowBackground(theme);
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
    if (
      storedTheme === "dark" ||
      storedTheme === "light" ||
      storedTheme === "system"
    ) {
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
