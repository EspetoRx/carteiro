<script setup lang="ts">
import { toRefs } from "vue";
import type { HeaderProps, HeaderEmits } from "../../types/app/header";
import { useHeaderController } from "../../composables/app/header/useHeaderController";
import HeaderBrandMenu from "./header/HeaderBrandMenu.vue";
import HeaderFileMenu from "./header/HeaderFileMenu.vue";
import HeaderWorkspaceMenu from "./header/HeaderWorkspaceMenu.vue";
import HeaderEnvironmentMenu from "./header/HeaderEnvironmentMenu.vue";
import HeaderFlowMenu from "./header/HeaderFlowMenu.vue";
import HeaderHistoryMenu from "./header/HeaderHistoryMenu.vue";
import HeaderViewMenu from "./header/HeaderViewMenu.vue";
import HeaderSelectors from "./header/HeaderSelectors.vue";
import HeaderWindowControls from "./header/HeaderWindowControls.vue";

const props = withDefaults(defineProps<HeaderProps>(), {
  tabCount: 1,
  canSaveToCollection: false,
  canSaveMultipleToCollection: false,
  themeMode: "system",
  workspaces: () => [],
  activeWorkspaceId: "",
  environments: () => [],
  activeEnvId: "",
  flows: () => [],
  history: () => [],
  devToolsOpen: false,
});
const emit = defineEmits<HeaderEmits>();
const context = useHeaderController(props, emit);
const {
  platform,
  isDesktop,
  isFullscreen,
  t,
  startWindowDragging,
  toggleMaximizeWindow,
} = toRefs(context);
</script>

<template>
  <header
    id="app-header"
    class="app-header"
    :class="[`platform-${platform}`, { 'app-header--fullscreen': isFullscreen }]"
  >
    <span
      id="fullscreen-state"
      class="app-header-screen-reader-only"
      role="status"
      aria-live="polite"
    >{{ t(isFullscreen ? "view.fullScreenActive" : "view.windowed") }}</span>
    <div class="header-left">
      <HeaderBrandMenu :context="context" />

      <nav class="app-menu-bar" aria-label="Application menu">
        <HeaderFileMenu :context="context" />
        <HeaderWorkspaceMenu :context="context" />

        <HeaderEnvironmentMenu :context="context" />

        <HeaderFlowMenu :context="context" />

        <HeaderHistoryMenu :context="context" />

        <HeaderViewMenu :context="context" />
      </nav>
    </div>

    <div
      v-if="isDesktop"
      class="titlebar-drag-region"
      @mousedown.left="startWindowDragging"
      @dblclick.prevent.stop="toggleMaximizeWindow"
    ></div>
    <HeaderSelectors :context="context" />

    <HeaderWindowControls :context="context" />
  </header>
</template>

<style>
@import "../../styles/app/app-header.css";
</style>
