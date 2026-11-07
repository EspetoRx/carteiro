<script setup lang="ts">
import { toRefs } from "vue";
import type { HeaderContext } from "../../../composables/app/header/useHeaderController";
import {
  PhFile,
  PhFileDoc,
  PhGear,
  PhInfo,
  PhPower,
} from "@phosphor-icons/vue";

const props = defineProps<{ context: HeaderContext }>();
const {
  t,
  isDesktop,
  platform,
  shortcut,
  openMenu,
  isBrandDragCursorVisible,
  activateMenuOnHover,
  run,
  startBrandDragOnHold,
  handleBrandMenuClick,
  toggleMaximizeWindow,
  quitCarteiro,
  history,
  emit,
} = toRefs(props.context);
</script>

<template>
  <div
    class="app-menu app-brand-menu"
    @mouseenter="activateMenuOnHover('app')"
  >
    <button
      class="brand-menu-trigger"
      :class="{
        active: openMenu === 'app',
        'brand-menu-dragging': isBrandDragCursorVisible,
      }"
      type="button"
      aria-label="Carteiro application menu"
      @mousedown.left="startBrandDragOnHold"
      @click.stop="handleBrandMenuClick"
      @dblclick.prevent.stop="toggleMaximizeWindow"
    >
      <img
        class="app-logo"
        src="../../../assets/carteiro.png"
        alt="Carteiro"
        draggable="false"
      />
      <span class="app-title">Carteiro</span>
    </button>
  
    <div v-if="openMenu === 'app'" class="dropdown-menu">
      <button
        class="dropdown-item history-entry"
        type="button"
        @click="run(() => emit('about'))"
      >
        <span class="menu-icon"><PhInfo :size="18"></PhInfo></span>
        <span>{{ t("app.about") }}</span>
        <span class="menu-shortcut">{{ shortcut("about-carteiro") }}</span>
      </button>
      <button
        class="dropdown-item"
        type="button"
        @click="run(() => emit('documentation'))"
        data-menu-action="open-documentation"
      >
        <span class="menu-icon"><PhFileDoc :size="18"></PhFileDoc></span>
        <span>{{ t("app.documentation") }}</span>
        <span class="menu-shortcut">{{ shortcut("open-documentation") }}</span>
      </button>
      <button
        class="dropdown-item"
        type="button"
        @click="run(() => emit('release-notes'))"
        data-menu-action="release-notes"
      >
        <span class="menu-icon"><PhFileDoc :size="18"></PhFileDoc></span>
        <span>{{ t("app.releaseNotes") }}</span>
        <span class="menu-shortcut">{{ shortcut("release-notes") }}</span>
      </button>
      <div class="dropdown-divider"></div>
      <button
        class="dropdown-item"
        type="button"
        @click="run(() => emit('settings'))"
        data-menu-action="open-settings"
        id="settings-open-header"
      >
        <span class="menu-icon"><PhGear :size="18"></PhGear></span>
        <span>{{ t("app.settings") }}</span>
        <span class="menu-shortcut">{{ shortcut("open-settings") }}</span>
      </button>
      <div v-if="isDesktop" class="dropdown-divider"></div>
      <button
        v-if="isDesktop"
        class="dropdown-item"
        type="button"
        data-menu-action="quit"
        @click="run(quitCarteiro)"
      >
        <span class="menu-icon"><PhPower :size="18"></PhPower></span>
        <span>{{ t("app.quit") }}</span>
        <span class="menu-shortcut">{{ platform === "macos" ? "Cmd+Q" : "Ctrl+Q" }}</span>
      </button>
    </div>
  </div>
</template>
