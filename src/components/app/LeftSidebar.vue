<!-- src/components/app/LeftSidebar.vue -->
<script setup lang="ts">
import { computed, onUnmounted, ref } from "vue";
import { resizeKeyboardValue } from "../../utils/app/resizeKeyboard";
import type { LeftSidebarTab } from "../../types/app/sidebar";
import type { HistoryItem } from "../../types/history/history";
import type { Workspace, SavedRequest } from "../../types/workspaces/workspace";
import type { Environment } from "../../types/environments/environment";
import type { Tab } from "../../types/app/tab";
import type { HttpMethod } from "../../types/requests/http";
import HistoryPanel from "../history/HistoryPanel.vue";
import WorkspacesPanel from "../workspaces/WorkspacesPanel.vue";
import EnvironmentsPanel from "../environments/EnvironmentsPanel.vue";
import FlowsPanel from "../flows/FlowsPanel.vue";
import GitPanel from "../git/GitPanel.vue";
import GitFilesPanel from "../git/GitFilesPanel.vue";
import { useI18n } from "../../i18n";
import { isDesktopRuntime } from "../../utils/requests/httpTransport";
import {
  PhClock,
  PhFolderOpen,
  PhPassword,
  PhPlay,
  PhGitBranch,
  PhFiles,
  PhCaretLeft,
  PhCaretRight,
} from "@phosphor-icons/vue";

const { t } = useI18n();
const isDesktop = isDesktopRuntime();
type GitLogLevel = "trace" | "debug" | "info" | "warn" | "error" | "off";

const sidebarContentWidth = ref(260);
const minimumSidebarContentWidth = 180;
const maximumSidebarContentWidth = 480;
let resizeStartX = 0;
let resizeStartWidth = sidebarContentWidth.value;

const props = defineProps<{
  activeTab: LeftSidebarTab;
  isOpen: boolean;
  history: HistoryItem[];
  workspaces: Workspace[];
  activeWorkspaceId: string;
  environments: Environment[];
  activeEnvId: string;
  tabs: Tab[];
  initialFlowId?: string;
  initialRequestId?: string;
  hasGitRepository: boolean;
  activeGitFilePath?: string;
  gitLogLevel: GitLogLevel;
}>();

const emit = defineEmits<{
  (e: "update:activeTab", tab: LeftSidebarTab): void;
  (e: "update:isOpen", isOpen: boolean): void;
  (e: "select-history", item: HistoryItem): void;
  (e: "clear-history"): void;
  (e: "delete-history", id: string): void;
  (e: "redact-history-credentials"): void;
  (e: "select-workspace", id: string): void;
  (e: "create-workspace"): void;
  (e: "delete-workspace", id: string): void;
  (e: "import-workspace-file"): void;
  (e: "export-workspace"): void;
  (
    e: "create-folder",
    payload: { workspaceId: string; parentId: string | null; name: string },
  ): void;
  (
    e: "delete-folder",
    payload: { workspaceId: string; folderId: string },
  ): void;
  (
    e: "create-request",
    payload: {
      workspaceId: string;
      folderId: string | null;
      name: string;
      method: HttpMethod;
    },
  ): void;
  (e: "open-request", req: SavedRequest): void;
  (
    e: "delete-request",
    payload: { workspaceId: string; requestId: string },
  ): void;
  (e: "select-env", id: string): void;
  (e: "open-environment", id: string): void;
  (e: "open-flow", flowId: string): void;
  (
    e: "import-workspace",
    workspace: Workspace,
    sourceFile?: { path: string; autoSave: boolean },
  ): void;
  (e: "close-tab", tabId: string): void;
  (
    e: "update-workspace-path",
    payload: { workspaceId: string; path: string },
  ): void;
  (e: "reload-workspace", workspace: Workspace): void;
  (e: "open-git-diff", payload: {
    path: string;
    original: string;
    modified: string;
    workspaceId: string;
  }): void;
  (e: "open-git-history", payload: { workspaceId: string; rootPath: string }): void;
  (e: "open-markdown-file", payload: {
    workspaceId: string;
    rootPath: string;
    fileName: string;
    contents: string;
  }): void;
  (e: "repository-status", payload: {
    workspaceId: string;
    isRepository: boolean;
    branch: string;
  } | null): void;
  (e: "open-git-file", payload: {
    workspaceId: string;
    rootPath: string;
    path: string;
    content: string;
  }): void;
  (e: "rename-git-file", payload: {
    workspaceId: string;
    oldPath: string;
    newPath: string;
  }): void;
  (e: "git-output", entry: {
    id: string;
    timestamp: number;
    level: Exclude<GitLogLevel, "off">;
    command: string;
    message: string;
  }): void;
  (e: "git-status", status: { message: string; state: "success" | "error" }): void;
}>();
const activeWorkspace = computed(
  () => props.workspaces.find((workspace) => workspace.id === props.activeWorkspaceId),
);

function handleIconClick(tab: LeftSidebarTab) {
  if (props.activeTab === tab && props.isOpen) {
    emit("update:isOpen", false);
  } else {
    emit("update:activeTab", tab);
    emit("update:isOpen", true);
  }
}

function toggleSidebar() {
  emit("update:isOpen", !props.isOpen);
}

function clampSidebarWidth(width: number) {
  return Math.min(
    getMaximumSidebarContentWidth(),
    Math.max(minimumSidebarContentWidth, width),
  );
}

function getMaximumSidebarContentWidth() {
  return Math.min(
    maximumSidebarContentWidth,
    Math.max(minimumSidebarContentWidth, window.innerWidth - 60),
  );
}

function resizeSidebar(event: PointerEvent) {
  sidebarContentWidth.value = clampSidebarWidth(
    resizeStartWidth + event.clientX - resizeStartX,
  );
}

function stopResizing() {
  window.removeEventListener("pointermove", resizeSidebar);
  window.removeEventListener("pointerup", stopResizing);
  window.removeEventListener("pointercancel", stopResizing);
}

function startResizing(event: PointerEvent) {
  if (event.button !== 0) return;
  event.preventDefault();
  resizeStartX = event.clientX;
  resizeStartWidth = sidebarContentWidth.value;
  window.addEventListener("pointermove", resizeSidebar);
  window.addEventListener("pointerup", stopResizing);
  window.addEventListener("pointercancel", stopResizing);
}

function handleResizeKeydown(event: KeyboardEvent) {
  const value = resizeKeyboardValue(event, sidebarContentWidth.value, minimumSidebarContentWidth,
    getMaximumSidebarContentWidth(), 260, "ArrowRight", "ArrowLeft", 16);
  if (value !== undefined) sidebarContentWidth.value = value;
}

function handleViewportResize() {
  sidebarContentWidth.value = clampSidebarWidth(sidebarContentWidth.value);
}

window.addEventListener("resize", handleViewportResize);

onUnmounted(() => {
  stopResizing();
  window.removeEventListener("resize", handleViewportResize);
});
</script>

<template>
  <aside
    class="left-sidebar-container"
    :class="{ collapsed: !isOpen }"
    :style="{ '--sidebar-content-width': `${sidebarContentWidth}px` }"
  >
    <div class="sidebar-icon-bar">
      <div class="icon-bar-top">
        <button
          id="sidebar-collections-toggle"
          class="icon-btn"
          :class="{ active: isOpen && activeTab === 'workspaces' }"
          :aria-pressed="isOpen && activeTab === 'workspaces'"
          :title="t('sidebar.workspaces')"
          :aria-label="t('sidebar.workspaces')"
          @click="handleIconClick('workspaces')"
        >
          <PhFolderOpen :size="22" weight="bold" />
        </button>

        <button
          class="icon-btn"
          :class="{ active: isOpen && activeTab === 'environments' }"
          :aria-pressed="isOpen && activeTab === 'environments'"
          :title="t('sidebar.environments')"
          id="environment-sidebar-trigger"
          @click="handleIconClick('environments')"
        >
          <PhPassword :size="22" weight="bold" />
        </button>

        <button
          class="icon-btn"
          :class="{ active: isOpen && activeTab === 'flows' }"
          :aria-pressed="isOpen && activeTab === 'flows'"
          id="sidebar-flows-toggle"
          data-testid="sidebar-flows-toggle"
          :title="t('sidebar.flows')"
          @click="handleIconClick('flows')"
        >
          <PhPlay :size="22" weight="bold" />
        </button>

        <button
          class="icon-btn"
          :class="{ active: isOpen && activeTab === 'history' }"
          :aria-pressed="isOpen && activeTab === 'history'"
          :title="t('sidebar.history')"
          id="sidebar-history-toggle"
          @click="handleIconClick('history')"
        >
          <PhClock :size="22" weight="bold" />
        </button>

        <button
          v-if="isDesktop"
          class="icon-btn"
          :class="{ active: isOpen && activeTab === 'git' }"
          :aria-pressed="isOpen && activeTab === 'git'"
          :title="t('sidebar.git')"
          id="sidebar-git-toggle"
          @click="handleIconClick('git')"
        >
          <PhGitBranch :size="22" weight="bold" />
        </button>

        <button
          v-if="isDesktop && hasGitRepository"
          class="icon-btn"
          :class="{ active: isOpen && activeTab === 'git-files' }"
          :aria-pressed="isOpen && activeTab === 'git-files'"
          :title="t('gitFiles.title')"
          id="sidebar-git-files-toggle"
          @click="handleIconClick('git-files')"
        >
          <PhFiles :size="22" weight="bold" />
        </button>
      </div>

      <div class="icon-bar-bottom">
        <button
          class="icon-btn toggle-sidebar-btn"
          id="sidebar-visibility-toggle"
          :title="isOpen ? 'Hide Sidebar' : 'Show Sidebar'"
          :aria-label="isOpen ? 'Hide Sidebar' : 'Show Sidebar'"
          :aria-pressed="isOpen"
          @click="toggleSidebar"
        >
          <PhCaretLeft v-if="isOpen" :size="20" weight="bold" />
          <PhCaretRight v-else :size="20" weight="bold" />
        </button>
      </div>
    </div>

    <div v-if="isOpen" class="sidebar-content-panel">
      <div
        class="sidebar-resize-handle"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        :aria-valuenow="sidebarContentWidth"
        aria-valuemin="180"
        :aria-valuemax="getMaximumSidebarContentWidth()"
        tabindex="0"
        @pointerdown="startResizing"
        @keydown="handleResizeKeydown"
      ></div>
      <WorkspacesPanel
        v-if="activeTab === 'workspaces'"
        :workspaces="workspaces"
        :active-workspace-id="activeWorkspaceId"
        :initial-request-id="initialRequestId"
        :tabs="tabs"
        @select-workspace="emit('select-workspace', $event)"
        @create-workspace="emit('create-workspace')"
        @delete-workspace="emit('delete-workspace', $event)"
        @import-workspace-file="emit('import-workspace-file')"
        @export-workspace="emit('export-workspace')"
        @create-folder="emit('create-folder', $event)"
        @delete-folder="emit('delete-folder', $event)"
        @create-request="emit('create-request', $event)"
        @open-request="emit('open-request', $event)"
        @delete-request="emit('delete-request', $event)"
        @import-workspace="
          (workspace, sourceFile) =>
            emit('import-workspace', workspace, sourceFile)
        "
      />

      <EnvironmentsPanel
        v-if="activeTab === 'environments'"
        :environments="environments"
        :active-env-id="activeEnvId"
        @select-env="emit('select-env', $event)"
        @open-environment="emit('open-environment', $event)"
      />

      <FlowsPanel
        v-if="activeTab === 'flows'"
        :workspaces="workspaces"
        :active-workspace-id="activeWorkspaceId"
        :compact="true"
        :initial-flow-id="initialFlowId"
        :tabs="tabs"
        @open-flow="emit('open-flow', $event)"
        @close-tab="emit('close-tab', $event)"
      />

      <HistoryPanel
        v-if="activeTab === 'history'"
        :history="history"
        @select="emit('select-history', $event)"
        @clear="emit('clear-history')"
        @delete="emit('delete-history', $event)"
        @redact-credentials="emit('redact-history-credentials')"
      />

      <GitPanel
        v-if="activeTab === 'git' && isDesktop"
        :key="activeWorkspaceId"
        :workspace="activeWorkspace"
        :git-log-level="gitLogLevel"
        @update-project-path="emit('update-workspace-path', $event)"
        @reload-workspace="emit('reload-workspace', $event)"
        @open-git-diff="emit('open-git-diff', $event)"
        @open-git-history="emit('open-git-history', $event)"
        @repository-status="emit('repository-status', $event)"
        @git-output="emit('git-output', $event)"
        @git-status="emit('git-status', $event)"
      />
      <p v-if="activeTab === 'git' && !isDesktop" id="git-web-unavailable" role="status">
        {{ t("git.webUnavailable") }}
      </p>

      <GitFilesPanel
        v-if="activeTab === 'git-files' && hasGitRepository && isDesktop"
        :key="activeWorkspaceId"
        :workspace="activeWorkspace"
        :tabs="tabs"
        :active-file-path="activeGitFilePath"
        @open-file="emit('open-git-file', $event)"
        @rename-file="emit('rename-git-file', $event)"
        @repository-status="emit('repository-status', $event)"
      />
    </div>
  </aside>
</template>

<style scoped>
@import "../../styles/app/left-sidebar.css";
</style>
