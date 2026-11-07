<script setup lang="ts">
import { AppStatusBar } from "../../utils/app/lazyAppComponents";
import type { StatusBarProps } from "../../types/app/statusBar";

defineProps<{
  status: StatusBarProps;
}>();

const emit = defineEmits<{
  (event: "select-workspace", workspaceId: string): void;
  (event: "select-env", environmentId: string): void;
  (event: "set-theme", mode: StatusBarProps["themeMode"]): void;
  (event: "toggle-dev-tools"): void;
}>();
</script>

<template>
  <AppStatusBar
    :theme-mode="status.themeMode"
    :request-status="status.requestStatus"
    :git-action-status="status.gitActionStatus"
    :workspaces="status.workspaces"
    :active-workspace-id="status.activeWorkspaceId"
    :active-environment-name="status.activeEnvironmentName"
    :environments="status.environments"
    :active-env-id="status.activeEnvId"
    :tab-count="status.tabCount"
    :dev-tools-open="status.devToolsOpen"
    :git-connected="status.gitConnected"
    :git-branch="status.gitBranch"
    @set-theme="emit('set-theme', $event)"
    @select-workspace="emit('select-workspace', $event)"
    @select-env="emit('select-env', $event)"
    @toggle-dev-tools="emit('toggle-dev-tools')"
  />
</template>
