<script setup lang="ts">
import { AppStatusBar, TerminalPanel } from "../../utils/app/lazyAppComponents";
import type { StatusBarProps } from "../../types/app/statusBar";
import type {
  DeveloperToolsView,
  GitLogLevel,
} from "../../types/developer-tools/developerTools";
import type { TerminalPanelProps } from "../../types/developer-tools/terminal";

defineProps<{
  status: StatusBarProps;
  terminal: TerminalPanelProps;
  terminalInitialized: boolean;
}>();

const emit = defineEmits<{
  (event: "select-workspace", workspaceId: string): void;
  (event: "select-env", environmentId: string): void;
  (event: "set-theme", mode: StatusBarProps["themeMode"]): void;
  (event: "toggle-dev-tools"): void;
  (event: "select-view", view: DeveloperToolsView): void;
  (event: "clear-console"): void;
  (event: "clear-git-output"): void;
  (event: "update-git-log-level", level: GitLogLevel): void;
  (event: "close-terminal"): void;
}>();
</script>

<template>
  <TerminalPanel
    v-if="terminalInitialized"
    :is-open="terminal.isOpen"
    :active-view="terminal.activeView"
    :console-entries="terminal.consoleEntries"
    :git-entries="terminal.gitEntries"
    :git-log-level="terminal.gitLogLevel"
    :memory-usage="terminal.memoryUsage"
    :cpu-usage="terminal.cpuUsage"
    :storage-usage="terminal.storageUsage"
    :process-id="terminal.processId"
    :runtime-seconds="terminal.runtimeSeconds"
    :open-files-size="terminal.openFilesSize"
    :format-bytes="terminal.formatBytes"
    @select-view="emit('select-view', $event)"
    @clear-console="emit('clear-console')"
    @clear-git-output="emit('clear-git-output')"
    @update-git-log-level="emit('update-git-log-level', $event)"
    @toggle="emit('close-terminal')"
  />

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
