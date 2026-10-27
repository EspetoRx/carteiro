<script setup lang="ts">
import { Icon } from "@iconify/vue";
import { PhCheck } from "@phosphor-icons/vue";
import { useI18n } from "../../i18n";
import type { Locale } from "../../i18n";
const { t, locale, locales, setLocale } = useI18n();
function changeLocale(code: Locale) {
  setLocale(code);
}
</script>

<template>
  <section
    id="settings-panel-language"
    class="settings-section"
    role="tabpanel"
    aria-labelledby="settings-tab-language"
    tabindex="0"
  >
    <header class="settings-section__header">
      <h2>{{ t("settings.language.title") }}</h2>
      <p>{{ t("settings.language.description") }}</p>
    </header>

    <div class="language-grid">
      <button
        v-for="option in locales"
        :key="option.code"
        :id="`settings-language-${option.code}`"
        type="button"
        class="language-card"
        :class="{ selected: locale === option.code }"
        :aria-pressed="locale === option.code"
        @click="changeLocale(option.code)"
      >
        <Icon :icon="option.flag" class="language-card__flag" />
        <span>{{ option.label }}</span>
        <PhCheck
          v-if="locale === option.code"
          :size="16"
          weight="bold"
          class="language-card__check"
        />
      </button>
    </div>
  </section>
</template>
