<script setup lang="ts">
import { PhGitBranch } from "@phosphor-icons/vue";
import { useI18n } from "../../../i18n";
import type { StatusBarProps } from "../../../types/app/statusBar";

defineProps<
  Pick<
    StatusBarProps,
    "requestStatus" | "gitActionStatus" | "gitConnected" | "gitBranch"
  >
>();
const { t } = useI18n();
</script>

<template>
  <span
    class="status-item"
    data-testid="status-request"
    role="status"
    :class="`status-item--${requestStatus.state}`"
  >
    <span class="status-indicator" aria-hidden="true"></span>
    <span class="status-label">{{ requestStatus.label }}</span>
  </span>
  <span
    v-if="gitActionStatus"
    class="status-item git-command-status"
    :class="`status-item--${gitActionStatus.state}`"
    :title="gitActionStatus.message"
    role="status"
  >
    <span class="status-indicator" aria-hidden="true"></span>
    <PhGitBranch :size="14" aria-hidden="true" />
    <span class="status-label">{{ gitActionStatus.message }}</span>
  </span>
  <span
    v-if="gitConnected"
    class="status-item git-status-indicator"
    :title="`${t('status.gitConnected')}: ${gitBranch || t('git.detachedHead')}`"
    :aria-label="`${t('status.gitConnected')}: ${gitBranch || t('git.detachedHead')}`"
  >
    <PhGitBranch :size="15" aria-hidden="true" />
    <span>{{ gitBranch || t("git.detachedHead") }}</span>
  </span>
</template>
