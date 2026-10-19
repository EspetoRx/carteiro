import assert from "node:assert/strict";
import { waitFor } from "../about-test/shared.mjs";
import { action, activeChoice, expect, languages, section, themes } from "./shared.mjs";

async function expectPersistedLocale(adapter, locale) {
  if (!adapter.storage) return;
  await waitFor(async () => {
    const state = await adapter.storage();
    return state.locale === locale && state.lang === locale;
  }, `locale "${locale}" to be persisted and applied to the document`);
}

export const presentationActions = [
  ...themes.map(theme => action(`appearance-${theme}`, "appearance", async a => {
    const before = await activeChoice(a, "settings-theme-", themes);
    try {
      await a.click(`settings-theme-${theme}`);
      await expect(a, `settings-theme-${theme}`, "pressed", true);
      if (a.storage) {
        const state = await a.storage();
        assert.equal(state.theme, theme);
        if (theme !== "system") assert.equal(state.themeName, theme);
      }
      await section(a, "general");
      await section(a, "appearance");
      await expect(a, `settings-theme-${theme}`, "pressed", true);
    } finally {
      await a.click(`settings-theme-${before}`);
    }
  })),
  ...languages.map(locale => action(`language-${locale}`, "language", async a => {
    const before = await activeChoice(a, "settings-language-", languages);
    const oldHeading = (await a.read("settings-tab-shortcuts")).text;
    try {
      await a.click(`settings-language-${locale}`);
      await expect(a, `settings-language-${locale}`, "pressed", true);
      await expectPersistedLocale(a, locale);
      if (before !== locale) assert.notEqual((await a.read("settings-tab-shortcuts")).text, oldHeading);
      await section(a, "general");
      await section(a, "language");
      await expect(a, `settings-language-${locale}`, "pressed", true);
    } finally {
      await a.click(`settings-language-${before}`);
      await expect(a, `settings-language-${before}`, "pressed", true);
      await expectPersistedLocale(a, before);
    }
  })),
];
