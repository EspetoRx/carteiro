<script setup lang="ts">
import { PhFiles, PhTerminal } from "@phosphor-icons/vue";
import { useI18n } from "../../i18n";
import StatusIndicators from "./status-bar/StatusIndicators.vue";
import StatusFileSessions from "./status-bar/StatusFileSessions.vue";
import StatusContextSelectors from "./status-bar/StatusContextSelectors.vue";
import StatusPreferences from "./status-bar/StatusPreferences.vue";
import { useStatusBarMenus } from "../../composables/app/status-bar/useStatusBarMenus";
import type { StatusBarProps, StatusBarEmits } from "../../types/app/statusBar";

defineProps<StatusBarProps>();
const emit = defineEmits<StatusBarEmits>();
const { t } = useI18n();
const { openMenu, toggleMenu, closeMenus } = useStatusBarMenus();
</script>

<template>
  <footer
    class="app-status-bar"
    id="app-status-bar"
    aria-label="Application status"
    style="overflow: visible !important; position: relative; z-index: 50"
  >
    <div class="app-status-bar__status">
      <StatusIndicators
        :request-status="requestStatus"
        :git-action-status="gitActionStatus"
        :git-connected="gitConnected"
        :git-branch="gitBranch"
      />
    </div>
    <div class="app-status-bar__leading-actions" data-testid="status-bar-leading-actions">
      <StatusFileSessions
        :open="openMenu === 'files'"
        @toggle-menu="toggleMenu('files')"
      />
      <StatusContextSelectors
        :workspaces="workspaces"
        :active-workspace-id="activeWorkspaceId"
        :active-environment-name="activeEnvironmentName"
        :environments="environments"
        :active-env-id="activeEnvId"
        :open-menu="openMenu"
        @select-workspace="emit('select-workspace', $event)"
        @select-env="emit('select-env', $event)"
        @toggle-menu="toggleMenu"
        @close-menu="closeMenus"
      />
    </div>
    <div class="app-status-bar__trailing-actions" data-testid="status-bar-trailing-actions">
      <span class="status-item status-item--right">
        <PhFiles class="status-compact-icon" :size="14" aria-hidden="true" />
        <span class="status-metric-value">{{ tabCount }}</span>
        <span class="status-metric-label">{{
          tabCount === 1 ? t("status.tab") : t("status.tabs")
        }}</span>
      </span>
      <button
        type="button"
        class="footer-icon-btn footer-panel-toggle"
        data-testid="status-dev-tools-toggle"
        :class="{ active: devToolsOpen }"
        :title="t('devTools.toggle')"
        :aria-label="t('devTools.toggle')"
        :aria-pressed="devToolsOpen"
        @click="emit('toggle-dev-tools')"
      >
        <PhTerminal :size="16" aria-hidden="true" />
      </button>

      <StatusPreferences
        :theme-mode="themeMode"
        :open-menu="openMenu"
        @set-theme="emit('set-theme', $event)"
        @toggle-menu="toggleMenu"
        @close-menu="closeMenus"
      />
    </div>
  </footer>
</template>

<style src="../../styles/app/app-status-bar.css"></style>
