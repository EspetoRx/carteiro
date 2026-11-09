import { ref, shallowRef } from "vue";
import en, { type MessageKey } from "./locales/en";
import {
  isWebWorkspaceMessageKey,
  webWorkspaceMessage,
  type WebWorkspaceMessageKey,
} from "./webWorkspace";

export type Locale =
  | "en"
  | "pt-BR"
  | "es"
  | "fr"
  | "zh-CN"
  | "ja"
  | "de"
  | "it"
  | "nl"
  | "ru"
  | "ko"
  | "zh-TW"
  | "ar"
  | "hi"
  | "tr"
  | "pl"
  | "uk"
  | "sv"
  | "da"
  | "no"
  | "fi"
  | "cs"
  | "el"
  | "ar-PS"
  | "id"
  | "th";
type LocaleMessages = Record<MessageKey, string>;
type LocaleLoader = () => Promise<{ default: LocaleMessages }>;

const localeLoaders: Record<Locale, LocaleLoader> = {
  en: () => Promise.resolve({ default: en }),
  "pt-BR": () => import("./locales/pt-BR"),
  es: () => import("./locales/es"),
  fr: () => import("./locales/fr"),
  "zh-CN": () => import("./locales/zh-CN"),
  ja: () => import("./locales/ja"),
  de: () => import("./locales/de"),
  it: () => import("./locales/it"),
  nl: () => import("./locales/nl"),
  ru: () => import("./locales/ru"),
  ko: () => import("./locales/ko"),
  "zh-TW": () => import("./locales/zh-TW"),
  ar: () => import("./locales/ar"),
  hi: () => import("./locales/hi"),
  tr: () => import("./locales/tr"),
  pl: () => import("./locales/pl"),
  uk: () => import("./locales/uk"),
  sv: () => import("./locales/sv"),
  da: () => import("./locales/da"),
  no: () => import("./locales/no"),
  fi: () => import("./locales/fi"),
  cs: () => import("./locales/cs"),
  el: () => import("./locales/el"),
  "ar-PS": () => import("./locales/ar"),
  id: () => import("./locales/id"),
  th: () => import("./locales/th"),
};

export const SUPPORTED_LOCALES: ReadonlyArray<{
  code: Locale;
  label: string;
  flag: string;
  emoji: string;
}> = [
  { code: "en", label: "English", flag: "flag:gb-eng-4x3", emoji: "\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}" },
  { code: "pt-BR", label: "Português (Brasil)", flag: "flag:br-4x3", emoji: "🇧🇷" },
  { code: "es", label: "Español", flag: "flag:es-4x3", emoji: "🇪🇸" },
  { code: "fr", label: "Français", flag: "flag:fr-4x3", emoji: "🇫🇷" },
  { code: "zh-CN", label: "简体中文", flag: "flag:cn-4x3", emoji: "🇨🇳" },
  { code: "ja", label: "日本語", flag: "flag:jp-4x3", emoji: "🇯🇵" },
  { code: "de", label: "Deutsch", flag: "flag:de-4x3", emoji: "🇩🇪" },
  { code: "it", label: "Italiano", flag: "flag:it-4x3", emoji: "🇮🇹" },
  { code: "nl", label: "Nederlands", flag: "flag:nl-4x3", emoji: "🇳🇱" },
  { code: "ru", label: "Русский", flag: "flag:ru-4x3", emoji: "🇷🇺" },
  { code: "ko", label: "한국어", flag: "flag:kr-4x3", emoji: "🇰🇷" },
  { code: "zh-TW", label: "繁體中文", flag: "flag:tw-4x3", emoji: "🇹🇼" },
  { code: "ar", label: "العربية", flag: "flag:sa-4x3", emoji: "🇸🇦" },
  { code: "hi", label: "हिन्दी", flag: "flag:in-4x3", emoji: "🇮🇳" },
  { code: "tr", label: "Türkçe", flag: "flag:tr-4x3", emoji: "🇹🇷" },
  { code: "pl", label: "Polski", flag: "flag:pl-4x3", emoji: "🇵🇱" },
  { code: "uk", label: "Українська", flag: "flag:ua-4x3", emoji: "🇺🇦" },
  { code: "sv", label: "Svenska", flag: "flag:se-4x3", emoji: "🇸🇪" },
  { code: "da", label: "Dansk", flag: "flag:dk-4x3", emoji: "🇩🇰" },
  { code: "no", label: "Norsk", flag: "flag:no-4x3", emoji: "🇳🇴" },
  { code: "fi", label: "Suomi", flag: "flag:fi-4x3", emoji: "🇫🇮" },
  { code: "cs", label: "Čeština", flag: "flag:cz-4x3", emoji: "🇨🇿" },
  { code: "el", label: "Ελληνικά", flag: "flag:gr-4x3", emoji: "🇬🇷" },
  { code: "ar-PS", label: "العربية (فلسطين)", flag: "flag:ps-4x3", emoji: "🇵🇸" },
  { code: "id", label: "Bahasa Indonesia", flag: "flag:id-4x3", emoji: "🇮🇩" },
  { code: "th", label: "ไทย", flag: "flag:th-4x3", emoji: "🇹🇭" },
];

const STORAGE_KEY = "carteiro-locale";

function updateDocumentLocale(next: Locale) {
  document.documentElement.lang = next;
  document.documentElement.dir = next === "ar" || next === "ar-PS" ? "rtl" : "ltr";
}

function detectInitialLocale(): Locale {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "he") return "ar-PS";
  if (stored && Object.prototype.hasOwnProperty.call(localeLoaders, stored)) {
    return stored as Locale;
  }

  const browserLanguage = navigator.language?.toLowerCase() ?? "";
  if (/^ar-ps(?:-|$)/.test(browserLanguage)) return "ar-PS";
  if (browserLanguage.startsWith("pt")) return "pt-BR";
  if (
    browserLanguage.startsWith("zh") &&
    (browserLanguage.includes("tw") ||
      browserLanguage.includes("hk") ||
      browserLanguage.includes("mo") ||
      browserLanguage.includes("hant"))
  ) {
    return "zh-TW";
  }
  if (/^(nb|nn|no)(-|$)/.test(browserLanguage)) return "no";

  const languageCode = browserLanguage.split(/[-_]/, 1)[0];
  return Object.prototype.hasOwnProperty.call(localeLoaders, languageCode)
    ? (languageCode as Locale)
    : "en";
}

const locale = ref<Locale>(detectInitialLocale());
const messages = shallowRef<LocaleMessages>(en);
updateDocumentLocale(locale.value);

export async function initializeI18n() {
  try {
    messages.value = await localeLoaders[locale.value]().then(
      (loaded) => loaded.default,
    );
  } catch (error) {
    console.error(`Unable to load locale "${locale.value}".`, error);
    locale.value = "en";
    updateDocumentLocale("en");
  }
}

let localeRequestId = 0;

async function setLocale(next: Locale) {
  const requestId = ++localeRequestId;
  try {
    const nextMessages = await localeLoaders[next]();
    if (requestId !== localeRequestId) return;
    messages.value = nextMessages.default;
    locale.value = next;
    localStorage.setItem(STORAGE_KEY, next);
    updateDocumentLocale(next);
  } catch (error) {
    console.error(`Unable to load locale "${next}".`, error);
  }
}

// Lê `locale.value`, então qualquer template ou computed que use `t` reage à troca.
function t(key: MessageKey | WebWorkspaceMessageKey, params?: Record<string, string | number>): string {
  const template: string = isWebWorkspaceMessageKey(key)
    ? webWorkspaceMessage(locale.value, key)
    : messages.value[key] ?? en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    name in params ? String(params[name]) : match,
  );
}

// Rótulos do menu nativo, indexados pelo id do item (chaves "native.<id>").
function nativeMenuLabels(): Record<string, string> {
  const labels: Record<string, string> = {};
  labels["view-full-screen"] = t("view.fullScreen");
  labels["next-workspace"] = t("ws.next");
  labels["previous-workspace"] = t("ws.previous");
  for (const { code, label, emoji } of SUPPORTED_LOCALES) {
    labels[`lang-${code}`] = `${emoji} ${label}`;
  }
  for (const key of Object.keys(en) as MessageKey[]) {
    if (key.startsWith("native.") && !key.startsWith("native.lang-")) {
      labels[key.slice(7)] = t(key);
    }
  }
  return labels;
}

export function useI18n() {
  return {
    locale,
    locales: SUPPORTED_LOCALES,
    setLocale,
    t,
    nativeMenuLabels,
  };
}

export type { MessageKey };
