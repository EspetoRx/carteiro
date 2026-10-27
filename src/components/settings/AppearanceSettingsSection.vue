<script setup lang="ts">
import { PhSun, PhMoon, PhCheck, PhComputerTower } from "@phosphor-icons/vue";
import { useI18n } from "../../i18n";
import { systemThemeOption, themeGroups, themePalettes, type ThemeId, type ThemeMode } from "../../utils/settings/themes";
defineProps<{ themeMode: ThemeMode }>();
const emit = defineEmits<{ (event: "set-theme", mode: ThemeMode): void }>();
const { t } = useI18n();
function themePreviewStyle(themeId: ThemeId) {
  const palette = themePalettes[themeId];
  return {
    "--preview-background": palette.background,
    "--preview-surface": palette.surface,
    "--preview-text": palette.text,
    "--preview-accent": palette.accent,
  };
}
</script>

<template>
  <section
    id="settings-panel-appearance"
    class="settings-section"
    role="tabpanel"
    aria-labelledby="settings-tab-appearance"
    tabindex="0"
  >
    <header class="settings-section__header">
      <h2>{{ t("settings.appearance.title") }}</h2>
      <p>{{ t("settings.appearance.description") }}</p>
    </header>

    <div
      v-for="group in themeGroups"
      :key="group.scheme"
      class="theme-group"
    >
      <h3>{{ group.label }}</h3>
      <div class="theme-grid">
        <button
          v-for="option in group.options"
          :key="option.id"
          :id="`settings-theme-${option.id}`"
          type="button"
          class="theme-card"
          :class="{ selected: themeMode === option.id }"
          :aria-pressed="themeMode === option.id"
          @click="emit('set-theme', option.id)"
        >
          <span
            class="theme-preview"
            :style="themePreviewStyle(option.id)"
            aria-hidden="true"
          >
            <span class="theme-preview__sidebar">
              <i></i>
              <i></i>
              <i></i>
            </span>
            <span class="theme-preview__main">
              <i class="theme-preview__line"></i>
              <i class="theme-preview__line short"></i>
              <i class="theme-preview__button"></i>
            </span>
          </span>
          <span class="theme-card__footer">
            <span class="theme-card__name">
              <PhSun v-if="group.scheme === 'light'" :size="15" />
              <PhMoon v-else :size="15" />
              {{ option.label }}
            </span>
            <span class="theme-palette" aria-hidden="true">
              <i
                v-for="color in themePalettes[option.id]"
                :key="color"
                :style="{ backgroundColor: color }"
              ></i>
            </span>
            <PhCheck
              v-if="themeMode === option.id"
              :size="16"
              weight="bold"
              class="theme-card__check"
            />
          </span>
        </button>
      </div>
    </div>

    <button
      id="settings-theme-system"
      type="button"
      class="system-theme-card"
      :class="{ selected: themeMode === systemThemeOption.id }"
      :aria-pressed="themeMode === systemThemeOption.id"
      @click="emit('set-theme', systemThemeOption.id)"
    >
      <span class="system-theme-card__preview" aria-hidden="true">
        <i></i><i></i>
      </span>
      <PhComputerTower :size="18" />
      <span>{{ t(systemThemeOption.labelKey) }}</span>
      <small>{{ t("settings.appearance.systemDescription") }}</small>
      <PhCheck
        v-if="themeMode === systemThemeOption.id"
        :size="16"
        weight="bold"
        class="theme-card__check"
      />
    </button>
  </section>
</template>
