<script setup lang="ts">
import { computed, nextTick, ref, watch } from "vue";
import { PhArrowDown, PhTrash } from "@phosphor-icons/vue";
import { useI18n } from "../../../i18n";
import { filterGitEntries } from "../../../utils/developer-tools/terminal/logFilters";
import { GIT_LOG_LEVELS } from "../../../utils/developer-tools/terminal/presets";
import type { GitLogLevel, GitOutputEntry } from "../../../types/developer-tools/developerTools";

const props = defineProps<{
  active: boolean;
  gitEntries: GitOutputEntry[];
  gitLogLevel: GitLogLevel;
}>();
const emit = defineEmits<{
  (event: "clear-git-output"): void;
  (event: "update-git-log-level", level: GitLogLevel): void;
}>();
const { t } = useI18n();
const gitFilter = ref("");
const isGitAutoScrollEnabled = ref(true);
const gitOutputViewport = ref<HTMLElement | null>(null);
const filteredGitEntries = computed(() =>
  filterGitEntries(props.gitEntries, gitFilter.value, props.gitLogLevel),
);

function handleLogLevelChange(event: Event) {
  if (!(event.target instanceof HTMLSelectElement)) return;
  const value = event.target.value;
  const level = GIT_LOG_LEVELS.find(level => level === value);
  if (level) emit("update-git-log-level", level);
}

watch(
  () => [
    filteredGitEntries.value.length,
    filteredGitEntries.value[filteredGitEntries.value.length - 1]?.id,
    props.active,
    isGitAutoScrollEnabled.value,
  ],
  async () => {
    if (!isGitAutoScrollEnabled.value || !props.active) return;
    await nextTick();
    const output = gitOutputViewport.value;
    if (output) output.scrollTop = output.scrollHeight;
  },
);
</script>

<template>
  <section
    v-if="active"
    class="terminal-panel__console terminal-panel__git-output"
    :aria-label="t('devTools.gitOutput')"
  >
    <div class="terminal-panel__console-toolbar">
      <label class="terminal-panel__console-filter">
        <input
          v-model="gitFilter"
          type="search"
          :aria-label="t('devTools.filterGitOutput')"
          :placeholder="t('devTools.filterPlaceholder')"
        />
      </label>
      <label class="terminal-panel__git-level">
        <span>{{ t("devTools.gitLogLevel") }}</span>
        <select
          :value="gitLogLevel"
          :aria-label="t('devTools.gitLogLevel')"
          @change="handleLogLevelChange"
        >
          <option v-for="level in GIT_LOG_LEVELS" :key="level" :value="level">
            {{ t(`devTools.logLevel.${level}`) }}
          </option>
        </select>
      </label>
      <div class="terminal-panel__console-actions">
        <button
          type="button"
          class="terminal-panel__action"
          :class="{ 'is-active': isGitAutoScrollEnabled }"
          :title="
            isGitAutoScrollEnabled
              ? t('devTools.disableAutoScroll')
              : t('devTools.enableAutoScroll')
          "
          :aria-label="
            isGitAutoScrollEnabled
              ? t('devTools.disableAutoScroll')
              : t('devTools.enableAutoScroll')
          "
          :aria-pressed="isGitAutoScrollEnabled"
          @click="isGitAutoScrollEnabled = !isGitAutoScrollEnabled"
        >
          <PhArrowDown :size="15" aria-hidden="true" />
        </button>
        <button
          type="button"
          class="terminal-panel__action"
          :title="t('devTools.clearGitOutput')"
          :aria-label="t('devTools.clearGitOutput')"
          :disabled="!gitEntries.length"
          @click="emit('clear-git-output')"
        >
          <PhTrash :size="15" aria-hidden="true" />
        </button>
      </div>
    </div>
    <div
      ref="gitOutputViewport"
      class="terminal-panel__console-output"
      aria-live="polite"
    >
      <p
        v-if="!filteredGitEntries.length"
        class="terminal-panel__console-empty"
      >
        {{
          gitLogLevel === "off"
            ? t("devTools.gitOutputOff")
            : gitEntries.length
              ? t("devTools.noMatchingLogs")
              : t("devTools.noGitLogs")
        }}
      </p>
      <article
        v-for="entry in filteredGitEntries"
        :key="entry.id"
        class="terminal-panel__console-entry terminal-panel__git-entry"
      >
        <time :datetime="new Date(entry.timestamp).toISOString()">
          {{ new Date(entry.timestamp).toLocaleTimeString() }}
        </time>
        <strong :class="`terminal-panel__git-level--${entry.level}`"
          >{{ entry.level.toUpperCase() }} · {{ entry.command }}</strong
        >
        <pre>{{ entry.message }}</pre>
      </article>
    </div>
  </section>
</template>
