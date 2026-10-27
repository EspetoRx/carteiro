import { ref, shallowRef } from "vue";
import en, { type MessageKey } from "./locales/en";

export type Locale = "en" | "pt-BR" | "es" | "fr" | "zh-CN" | "ja";
type LocaleMessages = Record<MessageKey, string>;
type LocaleLoader = () => Promise<{ default: LocaleMessages }>;

const localeLoaders: Record<Locale, LocaleLoader> = {
  en: () => Promise.resolve({ default: en }),
  "pt-BR": () => import("./locales/pt-BR"),
  es: () => import("./locales/es"),
  fr: () => import("./locales/fr"),
  "zh-CN": () => import("./locales/zh-CN"),
  ja: () => import("./locales/ja"),
};

export const SUPPORTED_LOCALES: ReadonlyArray<{
  code: Locale;
  label: string;
  flag: string;
}> = [
  { code: "en", label: "English", flag: "flag:us-4x3" },
  { code: "pt-BR", label: "Português (Brasil)", flag: "flag:br-4x3" },
  { code: "es", label: "Español", flag: "flag:es-4x3" },
  { code: "fr", label: "Français", flag: "flag:fr-4x3" },
  { code: "zh-CN", label: "简体中文", flag: "flag:cn-4x3" },
  { code: "ja", label: "日本語", flag: "flag:jp-4x3" },
];

const STORAGE_KEY = "carteiro-locale";

function detectInitialLocale(): Locale {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored && stored in localeLoaders) return stored as Locale;
  return navigator.language?.toLowerCase().startsWith("pt") ? "pt-BR" : "en";
}

const locale = ref<Locale>(detectInitialLocale());
const messages = shallowRef<LocaleMessages>(en);
document.documentElement.lang = locale.value;

export async function initializeI18n() {
  try {
    messages.value = await localeLoaders[locale.value]().then(
      (loaded) => loaded.default,
    );
  } catch (error) {
    console.error(`Unable to load locale "${locale.value}".`, error);
    locale.value = "en";
    document.documentElement.lang = "en";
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
    document.documentElement.lang = next;
  } catch (error) {
    console.error(`Unable to load locale "${next}".`, error);
  }
}

// Lê `locale.value`, então qualquer template ou computed que use `t` reage à troca.
function t(key: MessageKey, params?: Record<string, string | number>): string {
  const template: string = messages.value[key] ?? en[key] ?? key;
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
  for (const key of Object.keys(en) as MessageKey[]) {
    if (key.startsWith("native.")) labels[key.slice(7)] = t(key);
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
