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
