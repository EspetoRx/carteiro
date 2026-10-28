<script setup lang="ts">
import {
  PhPaintRoller,
  PhCaretUp,
  PhCheck,
  PhSun,
  PhMoon,
  PhComputerTower,
  PhGlobe,
} from "@phosphor-icons/vue";
import { Icon } from "@iconify/vue";
import { useI18n } from "../../../i18n";
import {
  systemThemeOption,
  themeGroups,
  type ThemeMode,
} from "../../../utils/settings/themes";
import type { StatusBarMenu } from "../../../types/app/statusBar";

defineProps<{ themeMode: ThemeMode; openMenu: StatusBarMenu }>();
const emit = defineEmits<{
  (event: "set-theme", mode: ThemeMode): void;
  (event: "toggle-menu", menu: "theme" | "language"): void;
  (event: "close-menu"): void;
}>();
const { t, locale, locales, setLocale } = useI18n();
</script>

<template>
  <span class="status-item footer-workspace-selector footer-icon-menu">
    <button
      type="button"
      class="footer-icon-btn footer-preference-btn"
      data-testid="status-theme-toggle"
      :title="t('view.appearance')"
      :aria-expanded="openMenu === 'theme'"
      @click.stop="emit('toggle-menu', 'theme')"
    >
      <span><PhPaintRoller :size="18" weight="regular"></PhPaintRoller></span>
      <span class="footer-icon-chevron"
        ><PhCaretUp :size="12" weight="regular"></PhCaretUp
      ></span>
    </button>
    <div
      v-if="openMenu === 'theme'"
      class="footer-dropup footer-dropup--right footer-dropup--themes"
    >
      <div
        v-for="group in themeGroups"
        :key="group.scheme"
        class="footer-theme-group"
      >
        <div class="footer-theme-group__label">{{ group.label }}</div>
        <button
          v-for="option in group.options"
          :key="option.id"
          type="button"
          class="footer-dropup-item"
          :data-testid="`status-theme-option-${option.id}`"
          :class="{ selected: themeMode === option.id }"
          @click="
            emit('set-theme', option.id);
            emit('close-menu');
          "
        >
          <span v-if="themeMode === option.id">
            <PhCheck :size="18"></PhCheck>
          </span>
          <PhSun v-else-if="group.scheme === 'light'" :size="18" />
          <PhMoon v-else :size="18" />
          <span>{{ option.label }}</span>
        </button>
      </div>
      <button
        type="button"
        class="footer-dropup-item"
        :data-testid="`status-theme-option-${systemThemeOption.id}`"
        :class="{ selected: themeMode === systemThemeOption.id }"
        @click="
          emit('set-theme', systemThemeOption.id);
          emit('close-menu');
        "
      >
        <span v-if="themeMode === systemThemeOption.id">
          <PhCheck :size="18"></PhCheck>
        </span>
        <PhComputerTower v-else :size="18" />
        <span>{{ t(systemThemeOption.labelKey) }}</span>
      </button>
    </div>
  </span>

  <span class="status-item footer-workspace-selector footer-icon-menu">
    <button
      type="button"
      class="footer-icon-btn footer-preference-btn"
      data-testid="status-language-toggle"
      :title="t('view.language')"
      :aria-expanded="openMenu === 'language'"
      @click.stop="emit('toggle-menu', 'language')"
    >
      <span><PhGlobe :size="18"></PhGlobe></span>
      <span class="footer-icon-chevron"
        ><PhCaretUp :size="12"></PhCaretUp
      ></span>
    </button>
    <div v-if="openMenu === 'language'" class="footer-dropup footer-dropup--right">
      <button
        v-for="option in locales"
        :key="option.code"
        type="button"
        class="footer-dropup-item"
        :data-testid="`status-language-option-${option.code}`"
        :class="{ selected: locale === option.code }"
        @click="
          setLocale(option.code);
          emit('close-menu');
        "
      >
        <span><Icon :icon="option.flag"></Icon></span>
        <span>{{ option.label }}</span>
        <PhCheck
          v-if="locale === option.code"
          :size="16"
          class="footer-dropup-check"
          aria-hidden="true"
        />
      </button>
    </div>
  </span>
</template>
