import { computed, onMounted, onUnmounted, ref } from "vue";
import { useI18n } from "../../i18n";
import { getThemeColorScheme, isThemeMode, themePalettes, type ThemeId } from "../../utils/settings/themes";

interface MonacoThemeApi {
  editor: {
    defineTheme(name: string, theme: {
      base: "vs" | "vs-dark";
      inherit: boolean;
      rules: Array<{ token: string; foreground: string }>;
      colors: Record<string, string>;
    }): void;
    setTheme(name: string): void;
  };
}

function selectedTheme(): ThemeId {
  const name = document.documentElement.dataset.themeName || null;
  if (isThemeMode(name) && name !== "system") return name;
  return document.documentElement.dataset.theme === "light" ? "light-default" : "dark-default";
}

export function useCodeEditorTheme() {
  const { t } = useI18n();
  const editorAccessibility = computed(() => ({
    ariaLabel: t("editor.code"),
    tabFocusMode: true,
    accessibilitySupport: "auto" as const,
  }));
  const editorTheme = ref(`carteiro-${selectedTheme()}`);
  let monaco: MonacoThemeApi | undefined;
  let observer: MutationObserver | undefined;

  function syncTheme() {
    const id = selectedTheme();
    editorTheme.value = `carteiro-${id}`;
    if (!monaco) return;
    const palette = themePalettes[id];
    const light = getThemeColorScheme(id) === "light";
    const styles = getComputedStyle(document.documentElement);
    const color = (property: string, fallback: string) =>
      styles.getPropertyValue(property).trim() || fallback;
    const background = color("--bg-input", palette.surface);
    const foreground = color("--text-main", palette.text);
    const muted = color("--text-muted", light ? "#616161" : "#a0a0a0");
    const border = color("--border-color", light ? "#d0d0d0" : "#454545");
    monaco.editor.defineTheme(editorTheme.value, {
      base: light ? "vs" : "vs-dark",
      inherit: true,
      rules: [],
      colors: {
        "editor.background": background,
        "editor.foreground": foreground,
        "editorLineNumber.foreground": muted,
        "editorLineNumber.activeForeground": foreground,
        "editorCursor.foreground": foreground,
        "editor.selectionBackground": `${palette.accent}40`,
        "editor.inactiveSelectionBackground": `${palette.accent}25`,
        "editor.lineHighlightBackground": color("--bg-hover", palette.surface),
        "editorGutter.background": background,
        "editorWhitespace.foreground": `${muted}70`,
        "editorWidget.background": palette.surface,
        "editorWidget.foreground": foreground,
        "editorWidget.border": border,
        "editorSuggestWidget.background": palette.surface,
        "editorSuggestWidget.foreground": foreground,
        "editorSuggestWidget.border": border,
        "editorSuggestWidget.selectedBackground": color("--bg-hover", palette.surface),
        "editorSuggestWidget.selectedForeground": foreground,
        "editorHoverWidget.background": palette.surface,
        "editorHoverWidget.foreground": foreground,
        "editorHoverWidget.border": border,
        "input.background": background,
        "input.foreground": foreground,
        "input.border": border,
        "focusBorder": palette.accent,
        "minimap.background": background,
        "diffEditor.insertedTextBackground": light ? "#16a34a20" : "#4ade8020",
        "diffEditor.removedTextBackground": light ? "#dc262620" : "#f8717120",
      },
    });
    monaco.editor.setTheme(editorTheme.value);
  }

  function prepareEditorTheme(api: MonacoThemeApi) {
    monaco = api;
    syncTheme();
  }

  onMounted(() => {
    syncTheme();
    observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-theme-name"],
    });
  });
  onUnmounted(() => observer?.disconnect());

  return { editorTheme, prepareEditorTheme, editorAccessibility };
}
