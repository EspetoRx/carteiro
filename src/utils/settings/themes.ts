export type ThemeId =
  | "light-default"
  | "light-monochrome"
  | "light-pastel"
  | "catppuccin-latte"
  | "vs-code-light"
  | "windows-95-98"
  | "windows-xp"
  | "windows-10"
  | "windows-11"
  | "macos-aqua"
  | "macos-big-sur"
  | "dark-default"
  | "dark-monochrome"
  | "dark-pastel"
  | "catppuccin-frappe"
  | "catppuccin-macchiato"
  | "catppuccin-mocha"
  | "nord"
  | "vs-code-dark"
  | "windows-vista"
  | "windows-7"
  | "macos-mojave"
  | "macos-sonoma";

export type ThemeMode = ThemeId | "system";
export type ThemeColorScheme = "light" | "dark";
export type ThemeCornerStyle = "square" | "rounded";

export interface ThemeColorPair {
  backgroundColor: string;
  textColor: string;
}

export interface ThemeAppearance {
  titleBar: ThemeColorPair & {
    opacityPercent: number;
  };
  windowControls: ThemeColorPair;
  window: {
    cornerStyle: ThemeCornerStyle;
    opacityPercent: number;
  };
  appHeader: {
    opacityPercent: number;
  };
  panels: {
    cornerStyle: ThemeCornerStyle;
  };
  buttons: {
    cornerStyle: ThemeCornerStyle;
  };
}

export interface ThemePalette {
  background: string;
  surface: string;
  text: string;
  accent: string;
  appearance?: ThemeAppearance;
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
  "windows-95-98": {
    background: "#c0c0c0",
    surface: "#d4d0c8",
    text: "#000000",
    accent: "#008000",
  },
  "windows-xp": {
    background: "#eaf3fb",
    surface: "#dceafb",
    text: "#1e3a5f",
    accent: "#316ac5",
  },
  "windows-10": {
    background: "#f3f3f3",
    surface: "#ffffff",
    text: "#1b1b1b",
    accent: "#0078d4",
  },
  "windows-11": {
    background: "#f3f6fb",
    surface: "#ffffff",
    text: "#1b1b1b",
    accent: "#0067c0",
  },
  "macos-aqua": {
    background: "#e7f2fc",
    surface: "#f7fbff",
    text: "#1d2b3a",
    accent: "#1683d8",
  },
  "macos-big-sur": {
    background: "#e9edf4",
    surface: "#f7f8fb",
    text: "#20242c",
    accent: "#3478c8",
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
  "windows-vista": {
    background: "#182b45",
    surface: "#243b5a",
    text: "#ecf5ff",
    accent: "#4aa3df",
  },
  "windows-7": {
    background: "#15283b",
    surface: "#23394d",
    text: "#f0f7ff",
    accent: "#3d9bd9",
  },
  "macos-mojave": {
    background: "#25272b",
    surface: "#303237",
    text: "#f2f2f4",
    accent: "#d19a66",
  },
  "macos-sonoma": {
    background: "#20232b",
    surface: "#2b2f39",
    text: "#f1f3f8",
    accent: "#8aa8ff",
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
      { id: "windows-95-98", label: "Windows 95/98" },
      { id: "windows-xp", label: "Windows XP" },
      { id: "windows-10", label: "Windows 10" },
      { id: "windows-11", label: "Windows 11" },
      { id: "macos-aqua", label: "Mac OS X Aqua" },
      { id: "macos-big-sur", label: "macOS Big Sur" },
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
      { id: "windows-vista", label: "Windows Vista" },
      { id: "windows-7", label: "Windows 7" },
      { id: "macos-mojave", label: "macOS Mojave" },
      { id: "macos-sonoma", label: "macOS Sonoma" },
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
    theme === "vs-code-light" ||
    theme === "windows-95-98" ||
    theme === "windows-xp" ||
    theme === "windows-10" ||
    theme === "windows-11" ||
    theme === "macos-aqua" ||
    theme === "macos-big-sur"
    ? "light"
    : "dark";
}
