<script setup lang="ts">
import { computed, ref } from "vue";
import { PhMagnifyingGlass, PhTrash } from "@phosphor-icons/vue";
import { useI18n } from "../../../i18n";
import { filterConsoleEntries } from "../../../utils/developer-tools/terminal/logFilters";
import type { ConsoleEntry } from "../../../types/developer-tools/developerTools";

const props = defineProps<{ active: boolean; consoleEntries: ConsoleEntry[] }>();
const emit = defineEmits<{ (event: "clear-console"): void }>();
const { t } = useI18n();
const consoleFilter = ref("");
const isConsoleFilterOpen = ref(false);
const filteredConsoleEntries = computed(() =>
  filterConsoleEntries(props.consoleEntries, consoleFilter.value),
);
</script>

<template>
  <section
    v-if="active"
    class="terminal-panel__console"
    :aria-label="t('devTools.console')"
  >
    <div class="terminal-panel__console-toolbar">
      <label
        v-if="isConsoleFilterOpen"
        class="terminal-panel__console-filter"
      >
        <input
          v-model="consoleFilter"
          type="search"
          :aria-label="t('devTools.filterConsole')"
          :placeholder="t('devTools.filterPlaceholder')"
          autofocus
        />
      </label>
      <div class="terminal-panel__console-actions">
        <button
          type="button"
          class="terminal-panel__action"
          :class="{ 'is-active': isConsoleFilterOpen }"
          :title="t('devTools.filterConsole')"
          :aria-label="t('devTools.filterConsole')"
          :aria-pressed="isConsoleFilterOpen"
          @click="
            isConsoleFilterOpen = !isConsoleFilterOpen;
            if (!isConsoleFilterOpen) consoleFilter = '';
          "
        >
          <PhMagnifyingGlass :size="15" aria-hidden="true" />
        </button>
        <button
          type="button"
          class="terminal-panel__action"
          :title="t('devTools.clearConsole')"
          :aria-label="t('devTools.clearConsole')"
          :disabled="!consoleEntries.length"
          @click="emit('clear-console')"
        >
          <PhTrash :size="15" aria-hidden="true" />
        </button>
      </div>
    </div>
    <div class="terminal-panel__console-output" aria-live="polite">
      <p
        v-if="filteredConsoleEntries.length === 0"
        class="terminal-panel__console-empty"
      >
        {{
          consoleEntries.length
            ? t("devTools.noMatchingLogs")
            : t("devTools.noLogs")
        }}
      </p>
      <article
        v-for="entry in filteredConsoleEntries"
        :key="entry.id"
        class="terminal-panel__console-entry"
      >
        <time :datetime="new Date(entry.timestamp).toISOString()">
          {{ new Date(entry.timestamp).toLocaleTimeString() }}
        </time>
        <strong>{{ entry.requestName }}</strong>
        <pre>{{ entry.message }}</pre>
      </article>
    </div>
  </section>
</template>
