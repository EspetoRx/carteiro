<script setup lang="ts">
import { isTauri } from "@tauri-apps/api/core";
import { computed, watch } from "vue";
import { useI18n } from "../../i18n";
import DeveloperToolsToolbar from "./terminal/DeveloperToolsToolbar.vue";
import TerminalSessionsView from "./terminal/TerminalSessionsView.vue";
import PerformanceView from "./terminal/PerformanceView.vue";
import ConsoleView from "./terminal/ConsoleView.vue";
import GitOutputView from "./terminal/GitOutputView.vue";
import { useTerminalResize } from "../../composables/developer-tools/terminal/useTerminalResize";
import { MIN_TERMINAL_HEIGHT } from "../../utils/developer-tools/terminal/presets";
import type { TerminalPanelProps, TerminalPanelEmits } from "../../types/developer-tools/terminal";

const props = defineProps<TerminalPanelProps>();
const emit = defineEmits<TerminalPanelEmits>();
const { t } = useI18n();
const isDesktop = isTauri();
const displayActiveView = computed(() =>
  !isDesktop && props.activeView === "terminal" ? "console" : props.activeView,
);
watch(
  () => props.activeView,
  view => {
    if (!isDesktop && view === "terminal") emit("select-view", "console");
  },
  { immediate: true },
);
const {
  terminalHeight,
  isResizing,
  getMaxTerminalHeight,
  startResizing,
  handleResizeKeydown,
  resetHeight,
} = useTerminalResize();
</script>

<template>
  <section
    v-show="isOpen"
    class="terminal-panel"
    data-testid="developer-tools-panel"
    id="developer-tools-panel"
    :class="{ 'terminal-panel--open': isOpen, 'is-resizing': isResizing }"
    :style="{ '--terminal-height': `${terminalHeight}px` }"
    :aria-hidden="!isOpen"
    :aria-label="t('devTools.title')"
  >
    <div
      class="terminal-resize-handle"
      :class="{ 'is-resizing': isResizing }"
      role="separator"
      aria-orientation="horizontal"
      :aria-label="t('terminal.resize')"
      :aria-valuenow="terminalHeight"
      :aria-valuemin="MIN_TERMINAL_HEIGHT"
      :aria-valuemax="getMaxTerminalHeight()"
      tabindex="0"
      @pointerdown="startResizing"
      @keydown="handleResizeKeydown"
      @dblclick="resetHeight"
    ></div>
    <DeveloperToolsToolbar
      :is-desktop="isDesktop"
      :display-active-view="displayActiveView"
      :console-count="consoleEntries.length"
      :git-count="gitEntries.length"
      @select-view="emit('select-view', $event)"
      @toggle="emit('toggle')"
    />
    <TerminalSessionsView
      :is-open="isOpen"
      :is-desktop="isDesktop"
      :active="displayActiveView === 'terminal'"
    />
    <PerformanceView
      v-if="activeView === 'performance'"
      :is-desktop="isDesktop"
      :memory-usage="memoryUsage"
      :cpu-usage="cpuUsage"
      :storage-usage="storageUsage"
      :process-id="processId"
      :runtime-seconds="runtimeSeconds"
      :open-files-size="openFilesSize"
      :format-bytes="formatBytes"
    />
    <ConsoleView
      :active="activeView === 'console'"
      :console-entries="consoleEntries"
      @clear-console="emit('clear-console')"
    />
    <GitOutputView
      :active="activeView === 'git-output'"
      :git-entries="gitEntries"
      :git-log-level="gitLogLevel"
      @clear-git-output="emit('clear-git-output')"
      @update-git-log-level="emit('update-git-log-level', $event)"
    />
  </section>
</template>

<style>
@import "@xterm/xterm/css/xterm.css";
@import "../../styles/developer-tools/terminal-panel.css";
</style>
