<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import RequestBar from "../requests/RequestBar.vue";
import { useI18n } from "../../i18n";
import { useResizablePanels } from "../../composables/app/useResizablePanels";
import type { useAppState } from "../../composables/app/useAppState";
import type { useAppTheme } from "../../composables/app/useAppTheme";
import type { useDocumentationExamples } from "../../composables/documentation/useDocumentationExamples";
import type { useGitWorkspaceIntegration } from "../../composables/git/useGitWorkspaceIntegration";
import type { Environment } from "../../types/environments/environment";
import type { Workspace } from "../../types/workspaces/workspace";
import type { Tab } from "../../types/app/tab";
import type { ThemeMode } from "../../utils/settings/themes";
import type { ResponseExecution } from "../../types/requests/execution";
import type { OpenApiOperationContract } from "../../types/workspaces/openapi";
import { updateOpenApiOperationDocumentation } from "../../utils/openapi/openapi";
import { showAppAlert } from "../../composables/app/useAppAlerts";
import {
  DocumentationView,
  EnvironmentVariablesTab,
  EventStreamPanel,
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

const props = defineProps<{
  tab: Tab;
  themeMode: ThemeMode;
  activeEnvVariables: Record<string, string>;
  globalEnvironments: Environment[];
  workspaces: Workspace[];
  activeWorkspaceId: string;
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
  executions: ResponseExecution[];
}>();

const emit = defineEmits<{
  (event: "cookie-manager"): void;
  (event: "compact-viewport"): void;
}>();

const { t } = useI18n();
const currentWorkspace = computed(
  () =>
    props.workspaces.find(
      (workspace) => workspace.id === props.tab.workspaceId,
    ) ??
    props.workspaces.find(
      (workspace) => workspace.id === props.activeWorkspaceId,
    ),
);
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

function updateOpenApiOperation(operation: OpenApiOperationContract) {
  const workspace = currentWorkspace.value;
  const previous = props.tab.openApiOperation;
  if (!workspace?.openApi || !previous) return;

  try {
    updateOpenApiOperationDocumentation(workspace, operation);
    props.tab.openApiOperation = operation;
    const savedRequest = workspace.requests.find(
      (request) => request.id === props.tab.savedRequestId,
    );
    if (savedRequest) savedRequest.openApiOperation = operation;
  } catch (error) {
    console.error("Unable to update OpenAPI documentation.", error);
    showAppAlert(
      t("openapi.editError", {
        error: error instanceof Error ? error.message : String(error),
      }),
    );
  }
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
            v-model:pathParams="tab.pathParams"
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
            :open-api-operation="tab.openApiOperation"
            :open-api-components="
              currentWorkspace?.openApi?.document.components
            "
            :open-api-version="currentWorkspace?.openApi?.openApiVersion"
            :test-result="tab.testResult"
            :horizontal-layout="isPanelsHorizontal"
            :show-layout-toggle="!isCompactViewport"
            @cookie-manager="emit('cookie-manager')"
            @update:open-api-operation="updateOpenApiOperation"
            @run-post-request-script="runPostRequestScript(tab)"
            @toggle-panel-layout="isPanelsHorizontal = !isPanelsHorizontal"
          />
          <div
            v-if="!isCompactViewport"
            class="panels-resize-handle"
            :id="`request-panels-resize-handle-${tab.id}`"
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
            :loading="tab.loading"
            class="flex-response-panel"
            :response="tab.response"
            :error="tab.errorMsg"
            :test-result="tab.testResult"
            :post-request-result="tab.postRequestResult"
            :executions="executions"
            :execution-id="tab.execution?.id"
          />
        </div>
      </template>
    </main>
  </div>
</template>
