import type { MessageKey } from "../../i18n/locales/en";
import type { SettingsSection } from "../../types/settings/navigation";

export const settingsSections: ReadonlyArray<{
  id: SettingsSection;
  labelKey: MessageKey;
}> = [
  { id: "general", labelKey: "settings.general.title" },
  { id: "proxy", labelKey: "settings.proxy.title" },
  { id: "certificates", labelKey: "settings.certificates.title" },
  { id: "appearance", labelKey: "settings.appearance.title" },
  { id: "language", labelKey: "settings.language.title" },
  { id: "security", labelKey: "settings.security.title" },
  { id: "shortcuts", labelKey: "settings.shortcuts.title" },
];
