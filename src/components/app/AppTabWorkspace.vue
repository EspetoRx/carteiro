<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import RequestBar from "../requests/RequestBar.vue";
import { useI18n } from "../../i18n";
import { useResizablePanels } from "../../composables/app/useResizablePanels";
import type { useAppState } from "../../composables/app/useAppState";
import type { useAppTheme } from "../../composables/app/useAppTheme";
import type { useDocumentationExamples } from "../../composables/documentation/useDocumentationExamples";
import type { useGitWorkspaceIntegration } from "../../composables/git/useGitWorkspaceIntegration";
import type { Flow } from "../../types/flows/flow";
import type { Environment } from "../../types/environments/environment";
import type { SavedRequest, Workspace } from "../../types/workspaces/workspace";
import type { Tab } from "../../types/app/tab";
import type { ThemeMode } from "../../utils/settings/themes";
import {
  DocumentationView,
  EnvironmentVariablesTab,
  EventStreamPanel,
  ExportSidebar,
  FlowsPanel,
  GitDiffTab,
  GitFileEditorTab,
  GitHistoryTab,
  GraphQLPanel,
  GrpcPanel,
  MarkdownEditorTab,
  MqttPanel,
  RequestPanel,
  ResponsePanel,
  SettingsTab,
  SocketIoPanel,
  WebSocketPanel,
} from "../../utils/app/lazyAppComponents";

type AppState = ReturnType<typeof useAppState>;
type GitIntegration = ReturnType<typeof useGitWorkspaceIntegration>;
type FlowView = {
  flow: Flow;
  requests: Array<SavedRequest & { flowStepNumber: number }>;
  missingRequestIds: string[];
};

const props = defineProps<{
  tab: Tab;
  themeMode: ThemeMode;
  activeEnvVariables: Record<string, string>;
  globalEnvironments: Environment[];
  workspaces: Workspace[];
  activeWorkspaceId: string;
  activeFlowCode: FlowView | null;
  isSidebarOpen: boolean;
  gitHistoryRefreshKey: number;
  setTheme: ReturnType<typeof useAppTheme>["setTheme"];
  openDocumentationFileCopy: ReturnType<
    typeof useDocumentationExamples
  >["openDocumentationFileCopy"];
  openGitDiff: GitIntegration["openGitDiff"];
  openGitFileHistory: GitIntegration["openGitFileHistory"];
  reloadWorkspaceAfterGitFileSave: GitIntegration["reloadWorkspaceAfterGitFileSave"];
  handleSend: AppState["handleSend"];
  handleCancel: AppState["handleCancel"];
  runPostRequestScript: AppState["runPostRequestScript"];
}>();

const emit = defineEmits<{
  (event: "close-sidebar"): void;
  (event: "cookie-manager"): void;
  (event: "compact-viewport"): void;
}>();

const { t } = useI18n();
const isPanelsHorizontal = ref(false);
const isCompactViewport = ref(
  typeof window !== "undefined" && window.innerWidth <= 640,
);
const {
  panelsSplitVertical,
  panelsSplitHorizontal,
  isPanelsResizing,
  panelsContainer,
  panelsSplitStyle,
  startPanelsResizing,
  handlePanelsResizeKeydown,
  resetPanelsSplit,
} = useResizablePanels(isPanelsHorizontal, isCompactViewport);

function handleViewportResize() {
  const isCompact = window.innerWidth <= 640;
  if (isCompact) {
    isPanelsHorizontal.value = false;
    emit("compact-viewport");
  }
  isCompactViewport.value = isCompact;
}

onMounted(() => window.addEventListener("resize", handleViewportResize));
onUnmounted(() => window.removeEventListener("resize", handleViewportResize));
</script>

<template>
  <div class="workspace-wrapper">
    <main class="main-content">
      <SettingsTab
        v-if="tab.isSettings"
        :theme-mode="themeMode"
        @set-theme="setTheme"
      />

      <DocumentationView
        v-else-if="tab.documentation"
        :key="`${tab.id}-documentation`"
        :initial-page-id="tab.documentation.pageId"
        @update:page-id="tab.documentation.pageId = $event"
        @open-documentation-file="openDocumentationFileCopy"
      />

      <GitDiffTab
        v-else-if="tab.gitDiff"
        :key="`${tab.id}-git-diff`"
        :tab="tab"
        @toggle-layout="tab.gitDiff.sideBySide = !tab.gitDiff.sideBySide"
      />

      <GitHistoryTab
        v-else-if="tab.gitHistory || tab.gitFileHistory"
        :key="`${tab.id}-git-history`"
        :tab="tab"
        :refresh-key="gitHistoryRefreshKey"
        @open-diff="openGitDiff"
        @open-file-history="openGitFileHistory"
      />

      <MarkdownEditorTab
        v-else-if="tab.markdownEditor"
        :key="`${tab.id}-markdown-editor`"
        :tab="tab"
      />

      <GitFileEditorTab
        v-else-if="tab.gitFileEditor"
        :key="`${tab.id}-git-file-editor`"
        :tab="tab"
        @saved="reloadWorkspaceAfterGitFileSave"
      />

      <EnvironmentVariablesTab
        v-else-if="tab.environmentId"
        :environments="globalEnvironments"
        :environment-id="tab.environmentId"
      />

      <FlowsPanel
        v-else-if="tab.flowId"
        class="flow-workspace"
        :workspaces="workspaces"
        :active-workspace-id="activeWorkspaceId"
        :initial-flow-id="tab.flowId"
      />

      <WebSocketPanel
        v-else-if="tab.protocol === 'websocket'"
        :key="`${tab.id}-websocket`"
        :tab="tab"
        :env-variables="activeEnvVariables"
      />

      <SocketIoPanel
        v-else-if="tab.protocol === 'socketio'"
        :key="`${tab.id}-socketio`"
        :tab="tab"
        :env-variables="activeEnvVariables"
      />

      <GraphQLPanel
        v-else-if="tab.protocol === 'graphql'"
        :key="`${tab.id}-graphql`"
        :tab="tab"
        :env-variables="activeEnvVariables"
      />

      <GrpcPanel
        v-else-if="tab.protocol === 'grpc'"
        :key="`${tab.id}-grpc`"
        :tab="tab"
        :env-variables="activeEnvVariables"
      />

      <MqttPanel
        v-else-if="tab.protocol === 'mqtt'"
        :key="`${tab.id}-mqtt`"
        :tab="tab"
        :env-variables="activeEnvVariables"
      />

      <EventStreamPanel
        v-else-if="tab.protocol === 'eventstream'"
        :key="`${tab.id}-eventstream`"
        :tab="tab"
        :env-variables="activeEnvVariables"
      />

      <template v-else>
        <RequestBar
          v-model:method="tab.method"
          v-model:url="tab.url"
          :loading="tab.loading"
          :variables="activeEnvVariables"
          @send="handleSend(tab)"
          @cancel="handleCancel(tab)"
        />

        <div
          ref="panelsContainer"
          class="request-response-panels"
          :class="{
            'request-response-panels--horizontal': isPanelsHorizontal,
            'is-resizing': isPanelsResizing,
          }"
          :style="panelsSplitStyle"
        >
          <RequestPanel
            :key="tab.id"
            v-model:body="tab.reqBody"
            v-model:bodyType="tab.bodyType"
            v-model:bodyDrafts="tab.bodyDrafts"
            v-model:queryParams="tab.queryParams"
            v-model:headerParams="tab.headerParams"
            v-model:auth="tab.auth"
            v-model:preRequestScript="tab.preRequestScript"
            v-model:testScript="tab.testScript"
            v-model:postRequestScript="tab.postRequestScript"
            :method="tab.method"
            :url="tab.url"
            :response="tab.response"
            :loading="tab.loading"
            :env-variables="activeEnvVariables"
            :test-result="tab.testResult"
            :horizontal-layout="isPanelsHorizontal"
            :show-layout-toggle="!isCompactViewport"
            @cookie-manager="emit('cookie-manager')"
            @run-post-request-script="runPostRequestScript(tab)"
            @toggle-panel-layout="
              isPanelsHorizontal = !isPanelsHorizontal
            "
          />
          <div
            v-if="!isCompactViewport"
            class="panels-resize-handle"
            :class="[
              isPanelsHorizontal
                ? 'panels-resize-handle--vertical'
                : 'panels-resize-handle--horizontal',
              { 'is-resizing': isPanelsResizing },
            ]"
            role="separator"
            :aria-orientation="isPanelsHorizontal ? 'vertical' : 'horizontal'"
            :aria-label="t('layout.resizePanels')"
            :aria-valuenow="
              Math.round(
                isPanelsHorizontal
                  ? panelsSplitHorizontal
                  : panelsSplitVertical,
              )
            "
            aria-valuemin="15"
            aria-valuemax="85"
            tabindex="0"
            @pointerdown="startPanelsResizing"
            @keydown="handlePanelsResizeKeydown"
            @dblclick="resetPanelsSplit"
          ></div>
          <ResponsePanel
            class="flex-response-panel"
            :response="tab.response"
            :error="tab.errorMsg"
            :test-result="tab.testResult"
            :post-request-result="tab.postRequestResult"
          />
        </div>
      </template>
    </main>

    <ExportSidebar
      v-if="!tab.environmentId && !tab.isSettings && !tab.documentation"
      :tab="tab"
      :flow="activeFlowCode?.flow"
      :flow-requests="activeFlowCode?.requests"
      :missing-flow-request-ids="activeFlowCode?.missingRequestIds"
      :is-open="isSidebarOpen"
      :env-variables="activeEnvVariables"
      @close="emit('close-sidebar')"
    />
  </div>
</template>
