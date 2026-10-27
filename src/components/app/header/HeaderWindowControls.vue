<script setup lang="ts">
import { toRefs } from "vue";
import type { HeaderContext } from "../../../composables/app/header/useHeaderController";
import {
  PhX,
  PhMinus,
  PhSquare,
} from "@phosphor-icons/vue";

const props = defineProps<{ context: HeaderContext }>();
const {
  isDesktop,
  platform,
  isMaximized,
  isFullscreen,
  minimizeWindow,
  toggleWindowControl,
  closeWindow,
} = toRefs(props.context);
</script>

<template>
  <div v-if="isDesktop" class="window-controls" aria-label="Window controls">
    <button
      class="window-control window-control-minimize"
      type="button"
      aria-label="Minimize window"
      title="Minimize"
      @click="minimizeWindow"
    >
      <PhMinus :size="16" />
    </button>
    <button
      class="window-control window-control-maximize"
      id="window-control-maximize"
      type="button"
      :aria-label="
        platform === 'macos'
          ? isFullscreen
            ? 'Exit full screen'
            : 'Enter full screen'
          : isMaximized
            ? 'Restore window'
            : 'Maximize window'
      "
      :title="
        platform === 'macos'
          ? isFullscreen
            ? 'Exit Full Screen'
            : 'Enter Full Screen'
          : isMaximized
            ? 'Restore'
            : 'Maximize'
      "
      @click="toggleWindowControl"
    >
      <PhSquare :size="13" />
    </button>
    <button
      class="window-control window-control-close"
      type="button"
      aria-label="Close window"
      title="Close"
      @click="closeWindow"
    >
      <PhX :size="16" />
    </button>
  </div>
</template>
