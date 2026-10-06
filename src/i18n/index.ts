import { ref } from "vue";
import en, { type MessageKey } from "./locales/en";
import ptBR from "./locales/pt-BR";
import es from "./locales/es";
import fr from "./locales/fr";
import zhCN from "./locales/zh-CN";
import ja from "./locales/ja";

// Para adicionar uma língua: criar locales/<code>.ts e registrar abaixo.
const messages = {
  en,
  "pt-BR": ptBR,
  es,
  fr,
  "zh-CN": zhCN,
  ja,
} as const;

export type Locale = keyof typeof messages;

export const SUPPORTED_LOCALES: ReadonlyArray<{
  code: Locale;
  label: string;
  flag: string;
}> = [
  { code: "en", label: "English", flag: "flag:us-4x3" },
  { code: "pt-BR", label: "Português (Brasil)", flag: "flag:br-4x3" },
  { code: "es", label: "Español", flag: "flag:es-4x3" },
  { code: "fr", label: "Français", flag: "flag:fr-4x3" },
  { code: "zh-CN", label: "简体中文", flag: "flag:ch-4x3" },
  { code: "ja", label: "日本語", flag: "flag:jp-4x3" },
];

const STORAGE_KEY = "carteiro-locale";

function detectInitialLocale(): Locale {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored && stored in messages) return stored as Locale;
  return navigator.language?.toLowerCase().startsWith("pt") ? "pt-BR" : "en";
}

const locale = ref<Locale>(detectInitialLocale());
document.documentElement.lang = locale.value;

function setLocale(next: Locale) {
  locale.value = next;
  localStorage.setItem(STORAGE_KEY, next);
  document.documentElement.lang = next;
}

// Lê `locale.value`, então qualquer template ou computed que use `t` reage à troca.
function t(key: MessageKey, params?: Record<string, string | number>): string {
  const template: string = messages[locale.value][key] ?? en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    name in params ? String(params[name]) : match,
  );
}

// Rótulos do menu nativo, indexados pelo id do item (chaves "native.<id>").
function nativeMenuLabels(): Record<string, string> {
  const labels: Record<string, string> = {};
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
