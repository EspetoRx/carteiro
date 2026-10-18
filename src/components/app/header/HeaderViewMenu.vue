<script setup lang="ts">
import { toRefs } from "vue";
import type { HeaderContext } from "../../../composables/app/header/useHeaderController";
import {
  PhEye,
  PhBracketsSquare,
  PhPaintRoller,
  PhMoon,
  PhSun,
  PhComputerTower,
  PhGlobe,
  PhCheck,
  PhCaretDown,
  PhCaretRight,
  PhTerminal,
} from "@phosphor-icons/vue";
import { Icon } from "@iconify/vue";

const props = defineProps<{ context: HeaderContext }>();
const {
  t,
  locale,
  locales,
  isLanguageOpen,
  shortcut,
  openMenu,
  isAppearanceOpen,
  toggleMenu,
  activateMenuOnHover,
  toggleAppearance,
  run,
  handleLocale,
  handleTheme,
  toggleFullScreen,
  themeMode,
  devToolsOpen,
  emit,
  themeGroups,
  systemThemeOption,
} = toRefs(props.context);
</script>

<template>
  <div class="app-menu" @mouseenter="activateMenuOnHover('view')">
    <button
      class="icon-menu-btn"
      :class="{ active: openMenu === 'view' }"
      type="button"
      @click.stop="toggleMenu('view')"
    >
      <PhEye :size="18"></PhEye>
      {{ t("menu.view") }}
    </button>
    <div v-if="openMenu === 'view'" class="dropdown-menu">
      <button
        class="dropdown-item"
        type="button"
        @click="run(toggleFullScreen)"
      >
        <span class="menu-icon"
          ><PhBracketsSquare :size="18"></PhBracketsSquare
        ></span>
        <span>{{ t("view.fullScreen") }}</span>
        <span class="menu-shortcut">Ctrl/Cmd+Enter</span>
      </button>
      <button
        class="dropdown-item"
        :class="{ selected: devToolsOpen }"
        type="button"
        @click="run(() => emit('toggle-dev-tools'))"
      >
        <span class="menu-icon"><PhTerminal :size="18" /></span>
        <span>{{ t("devTools.title") }}</span>
      </button>
      <div class="dropdown-submenu">
        <button
          class="dropdown-submenu-toggle"
          type="button"
          :aria-expanded="isAppearanceOpen"
          @click.stop="toggleAppearance"
        >
          <span class="menu-icon"
            ><PhPaintRoller :size="18"></PhPaintRoller
          ></span>
          <span>{{ t("view.appearance") }}</span>
          <span class="submenu-chevron">
            <PhCaretDown v-if="isAppearanceOpen" :size="14" aria-hidden="true" />
            <PhCaretRight v-else :size="14" aria-hidden="true" />
          </span>
        </button>
        <div
          v-if="isAppearanceOpen"
          class="dropdown-submenu-options appearance-theme-options"
        >
          <div v-for="group in themeGroups" :key="group.scheme">
            <div class="appearance-theme-group">{{ group.label }}</div>
            <button
              v-for="option in group.options"
              :key="option.id"
              class="dropdown-item"
              type="button"
              :class="{ selected: themeMode === option.id }"
              @click="handleTheme(option.id)"
            >
              <span class="menu-icon">
                <PhSun v-if="group.scheme === 'light'" :size="18" />
                <PhMoon v-else :size="18" />
              </span>
              <span>{{ option.label }}</span>
            </button>
          </div>
          <button
            class="dropdown-item"
            type="button"
            :class="{ selected: themeMode === systemThemeOption.id }"
            @click="handleTheme(systemThemeOption.id)"
          >
            <span class="menu-icon"
              ><PhComputerTower :size="18"></PhComputerTower
            ></span>
            <span>{{ t(systemThemeOption.labelKey) }}</span>
          </button>
        </div>
      </div>
      <div class="dropdown-submenu">
        <button
          class="dropdown-submenu-toggle"
          type="button"
          :aria-expanded="isLanguageOpen"
          @click.stop="isLanguageOpen = !isLanguageOpen"
        >
          <span class="menu-icon"><PhGlobe :size="18"></PhGlobe></span>
          <span>{{ t("view.language") }}</span>
          <span class="submenu-chevron">
            <PhCaretDown v-if="isLanguageOpen" :size="14" aria-hidden="true" />
            <PhCaretRight v-else :size="14" aria-hidden="true" />
          </span>
        </button>
        <div v-if="isLanguageOpen" class="dropdown-submenu-options">
          <button
            v-for="option in locales"
            :key="option.code"
            class="dropdown-item"
            type="button"
            :class="{ selected: locale === option.code } + 'flag-wraper'"
            @click="handleLocale(option.code)"
          >
            <span class="menu-icon"
              ><Icon :icon="option.flag" width="24"
            /></span>
            <span>{{ option.label }}</span>
            <span class="menu-shortcut">
              <PhCheck
                v-if="locale === option.code"
                :size="16"
                aria-hidden="true"
              />
            </span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
