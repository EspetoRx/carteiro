<script setup lang="ts">
import {
  PhMemory,
  PhCpu,
  PhDatabase,
  PhGauge,
  PhTerminal,
  PhFiles,
} from "@phosphor-icons/vue";
import { useI18n } from "../../../i18n";
import { formatRuntime } from "../../../utils/developer-tools/terminal/logFilters";
import type { TerminalPanelProps } from "../../../types/developer-tools/terminal";

defineProps<
  Pick<
    TerminalPanelProps,
    | "memoryUsage"
    | "cpuUsage"
    | "storageUsage"
    | "processId"
    | "runtimeSeconds"
    | "openFilesSize"
    | "formatBytes"
  > & { isDesktop: boolean }
>();
const { t } = useI18n();
</script>

<template>
  <div
    class="terminal-panel__viewport terminal-panel__performance"
  >
    <p v-if="!isDesktop" class="terminal-panel__performance-notice">
      {{ t("performance.browserNotice") }}
    </p>
    <article v-if="isDesktop" class="terminal-panel__metric">
      <PhMemory :size="20" aria-hidden="true" />
      <div>
        <h3>{{ t("performance.memory") }}</h3>
        <p>
          {{
            memoryUsage === null
              ? "—"
              : `${(memoryUsage / 1024 / 1024).toFixed(1)} MB`
          }}
        </p>
      </div>
    </article>
    <article v-if="isDesktop" class="terminal-panel__metric">
      <PhCpu :size="20" aria-hidden="true" />
      <div>
        <h3>{{ t("performance.cpu") }}</h3>
        <p>{{ cpuUsage === null ? "—" : `${cpuUsage.toFixed(1)}%` }}</p>
      </div>
    </article>
    <article class="terminal-panel__metric">
      <PhDatabase :size="20" aria-hidden="true" />
      <div>
        <h3>{{ t("performance.storageCache") }}</h3>
        <p>
          {{ storageUsage === null ? "—" : formatBytes(storageUsage) }}
        </p>
      </div>
    </article>
    <article v-if="isDesktop" class="terminal-panel__metric">
      <PhGauge :size="20" aria-hidden="true" />
      <div>
        <h3>{{ t("performance.processId") }}</h3>
        <p>{{ processId === null ? "—" : processId }}</p>
      </div>
    </article>
    <article class="terminal-panel__metric">
      <PhTerminal :size="20" aria-hidden="true" />
      <div>
        <h3>{{ t("performance.runtime") }}</h3>
        <p>{{ formatRuntime(runtimeSeconds) }}</p>
      </div>
    </article>
    <article
      v-if="isDesktop && openFilesSize !== null"
      class="terminal-panel__metric"
    >
      <PhFiles :size="20" aria-hidden="true" />
      <div>
        <h3>{{ t("performance.openFilesSize") }}</h3>
        <p>{{ formatBytes(openFilesSize) }}</p>
      </div>
    </article>
  </div>
</template>
