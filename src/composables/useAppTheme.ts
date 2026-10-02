// src/composables/useAppTheme.ts
import { ref, onMounted, onUnmounted } from "vue";

export type ThemeMode = "dark" | "light" | "system";

export function useAppTheme() {
  const themeMode = ref<ThemeMode>("system");
  let systemThemeMedia: MediaQueryList | undefined;

  function applyTheme() {
    const prefersLight = systemThemeMedia?.matches ?? false;
    const theme =
      themeMode.value === "system"
        ? prefersLight
          ? "light"
          : "dark"
        : themeMode.value;
    document.documentElement.dataset.theme = theme;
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
