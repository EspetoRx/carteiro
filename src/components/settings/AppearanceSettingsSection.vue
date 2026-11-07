<script setup lang="ts">
import { ref } from "vue";
import {
  PhSun, PhMoon, PhCheck, PhComputerTower, PhFolder, PhPaperPlaneTilt,
  PhGitBranch, PhGear, PhMagnifyingGlass,
} from "@phosphor-icons/vue";
import { useI18n } from "../../i18n";
import { systemThemeOption, themeGroups, themePalettes, type ThemeId, type ThemeMode } from "../../utils/settings/themes";
import { iconPacks, selectedIconPack, setIconPack } from "../../utils/settings/iconPacks";
defineProps<{ themeMode: ThemeMode }>();
const emit = defineEmits<{ (event: "set-theme", mode: ThemeMode): void }>();
const { t } = useI18n();
const iconPackError = ref("");
function changeIconPack(event: Event) {
  const select = event.target;
  if (!(select instanceof HTMLSelectElement)) return;
  const pack = iconPacks.find((option) => option.id === select.value);
  if (!pack) {
    select.value = selectedIconPack.value;
    return;
  }
  try {
    setIconPack(pack.id);
    iconPackError.value = "";
  } catch (error) {
    iconPackError.value = error instanceof Error ? error.message : String(error);
    select.value = selectedIconPack.value;
  }
}
function themePreviewStyle(themeId: ThemeId) {
  const palette = themePalettes[themeId];
  return {
    "--preview-background": palette.background,
    "--preview-surface": palette.surface,
    "--preview-text": palette.text,
    "--preview-accent": palette.accent,
  };
}
function themePaletteColors(themeId: ThemeId) {
  const { background, surface, text, accent } = themePalettes[themeId];
  return [background, surface, text, accent];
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
                v-for="color in themePaletteColors(option.id)"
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

    <section class="icon-pack-section" aria-labelledby="settings-icon-pack-title">
      <header class="icon-pack-section__header">
        <h3 id="settings-icon-pack-title">{{ t("settings.appearance.iconPack") }}</h3>
        <p>{{ t("settings.appearance.iconPackDescription") }}</p>
      </header>
      <p v-if="iconPackError" class="icon-pack-section__error" role="alert">
        {{ t("settings.appearance.iconPackError", { error: iconPackError }) }}
      </p>
      <div class="icon-pack-control">
        <select
          id="settings-icon-pack"
          class="icon-pack-select"
          :value="selectedIconPack"
          aria-labelledby="settings-icon-pack-title"
          @change="changeIconPack"
        >
          <option v-for="pack in iconPacks" :key="pack.id" :value="pack.id">
            {{ pack.label }}
          </option>
        </select>
        <span class="icon-pack-preview" aria-hidden="true">
          <PhFolder :size="19" />
          <PhPaperPlaneTilt :size="19" />
          <PhGitBranch :size="19" />
          <PhMagnifyingGlass :size="19" />
          <PhGear :size="19" />
        </span>
      </div>
      <p v-if="selectedIconPack === 'tango' || selectedIconPack === 'oxygen' || selectedIconPack === 'gnome'" class="icon-pack-section__notice">
        {{ t("settings.appearance.classicFallback", { pack: selectedIconPack === 'tango' ? 'Tango' : selectedIconPack === 'oxygen' ? 'Oxygen' : 'GNOME' }) }}
      </p>
      <p v-if="selectedIconPack === 'win95-inspired'" class="icon-pack-section__notice">
        {{ t("settings.appearance.win95Fallback") }}
      </p>
      <p class="icon-pack-section__credits">
        Font Awesome Free by Fonticons, Inc. ·
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> ·
        <a href="https://fontawesome.com/" target="_blank" rel="noopener noreferrer">fontawesome.com</a>
        (Iconify)
      </p>
    </section>
  </section>
</template>
