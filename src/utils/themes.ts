export type ThemeId =
  | "light-default"
  | "light-monochrome"
  | "light-pastel"
  | "catppuccin-latte"
  | "vs-code-light"
  | "dark-default"
  | "dark-monochrome"
  | "dark-pastel"
  | "catppuccin-frappe"
  | "catppuccin-macchiato"
  | "catppuccin-mocha"
  | "nord"
  | "vs-code-dark";

export type ThemeMode = ThemeId | "system";
export type ThemeColorScheme = "light" | "dark";

export interface ThemePalette {
  background: string;
  surface: string;
  text: string;
  accent: string;
}

export const themePalettes: Record<ThemeId, ThemePalette> = {
  "light-default": {
    background: "#f4f6f8",
    surface: "#ffffff",
    text: "#17212b",
    accent: "#0e639c",
  },
  "light-monochrome": {
    background: "#f4f4f4",
    surface: "#ffffff",
    text: "#202020",
    accent: "#555555",
  },
  "light-pastel": {
    background: "#f8f2f8",
    surface: "#fffaff",
    text: "#3f3442",
    accent: "#9b6bab",
  },
  "catppuccin-latte": {
    background: "#eff1f5",
    surface: "#e6e9ef",
    text: "#4c4f69",
    accent: "#8839ef",
  },
  "vs-code-light": {
    background: "#f3f3f3",
    surface: "#ffffff",
    text: "#333333",
    accent: "#007acc",
  },
  "dark-default": {
    background: "#1e1e1e",
    surface: "#252526",
    text: "#ffffff",
    accent: "#0e639c",
  },
  "dark-monochrome": {
    background: "#171717",
    surface: "#222222",
    text: "#eeeeee",
    accent: "#4b4b4b",
  },
  "dark-pastel": {
    background: "#242033",
    surface: "#302a45",
    text: "#f4edff",
    accent: "#d8aaff",
  },
  "catppuccin-frappe": {
    background: "#303446",
    surface: "#292c3c",
    text: "#c6d0f5",
    accent: "#8caaee",
  },
  "catppuccin-macchiato": {
    background: "#24273a",
    surface: "#1e2030",
    text: "#cad3f5",
    accent: "#8aadf4",
  },
  "catppuccin-mocha": {
    background: "#1e1e2e",
    surface: "#181825",
    text: "#cdd6f4",
    accent: "#89b4fa",
  },
  nord: {
    background: "#2e3440",
    surface: "#3b4252",
    text: "#eceff4",
    accent: "#88c0d0",
  },
  "vs-code-dark": {
    background: "#1e1e1e",
    surface: "#181818",
    text: "#cccccc",
    accent: "#007acc",
  },
};

export const themeGroups = [
  {
    scheme: "light",
    label: "Light",
    options: [
      { id: "light-default", label: "Light Mode default" },
      { id: "light-monochrome", label: "Light Monochrome" },
      { id: "light-pastel", label: "Light Pastel" },
      { id: "catppuccin-latte", label: "Catppuccin Latte" },
      { id: "vs-code-light", label: "VS Code Light" },
    ],
  },
  {
    scheme: "dark",
    label: "Dark",
    options: [
      { id: "dark-default", label: "Dark Mode default" },
      { id: "dark-monochrome", label: "Dark Monochrome" },
      { id: "dark-pastel", label: "Dark Pastel" },
      { id: "catppuccin-frappe", label: "Catppuccin Frappe" },
      { id: "catppuccin-macchiato", label: "Catppuccin Macchiato" },
      { id: "catppuccin-mocha", label: "Catppuccin Mocha" },
      { id: "nord", label: "Nord" },
      { id: "vs-code-dark", label: "VS Code Dark" },
    ],
  },
] as const satisfies ReadonlyArray<{
  scheme: ThemeColorScheme;
  label: string;
  options: ReadonlyArray<{ id: ThemeId; label: string }>;
}>;

export const systemThemeOption = {
  id: "system",
  labelKey: "view.system",
} as const;

export function isThemeMode(value: string | null): value is ThemeMode {
  return (
    value === "system" ||
    themeGroups.some((group) =>
      group.options.some((option) => option.id === value),
    )
  );
}

export function getThemeColorScheme(theme: ThemeId): ThemeColorScheme {
  return theme.startsWith("light-") ||
    theme === "catppuccin-latte" ||
    theme === "vs-code-light"
    ? "light"
    : "dark";
}
