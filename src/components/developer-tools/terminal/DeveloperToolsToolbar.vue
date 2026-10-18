<script setup lang="ts">
import { PhTerminal, PhGauge, PhGitBranch, PhX } from "@phosphor-icons/vue";
import { useI18n } from "../../../i18n";
import type { DeveloperToolsView } from "../../../types/developer-tools/developerTools";

defineProps<{
  isDesktop: boolean;
  displayActiveView: DeveloperToolsView;
  consoleCount: number;
  gitCount: number;
}>();
const emit = defineEmits<{
  (event: "select-view", view: DeveloperToolsView): void;
  (event: "toggle"): void;
}>();
const { t } = useI18n();
</script>

<template>
  <header class="terminal-panel__toolbar">
    <div class="terminal-panel__views" role="tablist">
      <button
        v-if="isDesktop"
        type="button"
        role="tab"
        class="terminal-panel__view-tab"
        :class="{ 'is-active': displayActiveView === 'terminal' }"
        :aria-selected="displayActiveView === 'terminal'"
        @click="emit('select-view', 'terminal')"
      >
        <PhTerminal :size="15" aria-hidden="true" />
        {{ t("view.terminal") }}
      </button>
      <button
        type="button"
        role="tab"
        class="terminal-panel__view-tab"
        :class="{ 'is-active': displayActiveView === 'performance' }"
        :aria-selected="displayActiveView === 'performance'"
        @click="emit('select-view', 'performance')"
      >
        <PhGauge :size="15" aria-hidden="true" />
        {{ t("view.performance") }}
      </button>
      <button
        type="button"
        role="tab"
        class="terminal-panel__view-tab"
        :class="{ 'is-active': displayActiveView === 'console' }"
        :aria-selected="displayActiveView === 'console'"
        @click="emit('select-view', 'console')"
      >
        <PhTerminal :size="15" aria-hidden="true" />
        {{ t("devTools.console") }}
        <span
          v-if="consoleCount"
          class="terminal-panel__console-count"
        >
          {{ consoleCount }}
        </span>
      </button>
      <button
        type="button"
        role="tab"
        class="terminal-panel__view-tab"
        :class="{ 'is-active': displayActiveView === 'git-output' }"
        :aria-selected="displayActiveView === 'git-output'"
        @click="emit('select-view', 'git-output')"
      >
        <PhGitBranch :size="15" aria-hidden="true" />
        {{ t("devTools.gitOutput") }}
        <span v-if="gitCount" class="terminal-panel__console-count">
          {{ gitCount }}
        </span>
      </button>
    </div>
    <button
      type="button"
      class="terminal-panel__action terminal-panel__hide"
      :aria-label="t('terminal.toggle')"
      :title="t('terminal.toggle')"
      @click="emit('toggle')"
    >
      <PhX :size="16" aria-hidden="true" />
    </button>
  </header>
</template>
