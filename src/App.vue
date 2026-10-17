<!-- src/App.vue -->
<script setup lang="ts">
import RequestBar from "./components/requests/RequestBar.vue";
import WindowResizeHandles from "./components/layout/WindowResizeHandles.vue";
import EmptyStateView from "./components/common/EmptyStateView.vue";
import AppLoadingScreen from "./components/common/AppLoadingScreen.vue";
import WorkspaceCreateModal from "./components/modals/WorkspaceCreateModal.vue";
import GitCloneModal from "./components/modals/GitCloneModal.vue";
import WorkspaceImportRenameModal from "./components/modals/WorkspaceImportRenameModal.vue";
import DuplicateNamesModal, {
  type DuplicateNameEntry,
} from "./components/modals/DuplicateNamesModal.vue";
import WorkspaceDeleteModal from "./components/modals/WorkspaceDeleteModal.vue";
import AutoSavePromptModal from "./components/modals/AutoSavePromptModal.vue";
import FileAlreadyOpenModal from "./components/modals/FileAlreadyOpenModal.vue";
import EnvironmentModals from "./components/modals/EnvironmentModals.vue";
import CreateRequestModal from "./components/modals/CreateRequestModal.vue";
import AboutModal from "./components/modals/AboutModal.vue";
import CookieManagerModal from "./components/modals/CookieManagerModal.vue";
import { emit, listen, type UnlistenFn } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { useI18n, type Locale } from "./i18n";
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  watch,
} from "vue";
import {
  getShortcutBinding,
  matchesShortcut,
  shortcutDefinitions,
  useShortcuts,
} from "./utils/shortcuts";

import { useAppState } from "./composables/useAppState";
import { useEnvironments } from "./composables/useEnvironments";
import { useEnvironmentActions } from "./composables/useEnvironmentActions";
import { useFlowActions } from "./composables/useFlowActions";
import FlowDeleteModal from "./components/modals/FlowDeleteModal.vue";
import { useWorkspaceActions } from "./composables/useWorkspaceActions";
import { useSystemMetrics } from "./composables/useSystemMetrics";
import { isDesktopRuntime } from "./utils/httpTransport";
import { readTextFile } from "./utils/fileSystem";
import { useAppTheme } from "./composables/useAppTheme";
import AlertModal from "./components/modals/AlertModal.vue";
import { useWorkspaceFileHandler } from "./composables/useWorkspaceFileHandler";
import PasteRequestModal from "./components/modals/PasteRequestModal.vue";
import FileSessionRecoveryModal from "./components/modals/FileSessionRecoveryModal.vue";
import type { ParsedRequestCode } from "./utils/requestCodeParser";
import { getEffectiveHeaders } from "./utils/codeGenerators";
import {
  completeFileSessionRecovery,
  forgetPersistedFileSession,
  pendingFileSessionRecoveries,
  registerFileSession,
  totalOpenFileSizeBytes,
  unregisterFileSessionsByOwner,
  type PersistedFileSession,
} from "./composables/useFileSessions";
import { registerWorkspaceFileSession } from "./composables/useWorkspaceFileSession";
import { registerEnvironmentFileSession } from "./composables/useEnvironmentActions";
import { registerFlowFileSession } from "./composables/useFlowFileHandler";
import { useWorkspaceProjectSync } from "./composables/useWorkspaceProjectSync";
import { useResizablePanels } from "./composables/useResizablePanels";
import {
  loadWorkspaceProject,
  syncWorkspaceProject,
} from "./utils/workspaceProject";
import type { Flow } from "./types/flow";
import type { Environment, Workspace } from "./types/sidebar";
import type { Tab } from "./types/tab";

const RequestPanel = defineAsyncComponent(
  () => import("./components/requests/RequestPanel.vue"),
);
const ResponsePanel = defineAsyncComponent(
  () => import("./components/requests/ResponsePanel.vue"),
);
const AppHeader = defineAsyncComponent(
  () => import("./components/layout/AppHeader.vue"),
);
const TabBar = defineAsyncComponent(
  () => import("./components/layout/TabBar.vue"),
);
const AppStatusBar = defineAsyncComponent(
  () => import("./components/layout/AppStatusBar.vue"),
);
const EnvironmentVariablesTab = defineAsyncComponent(
  () => import("./components/layout/EnvironmentVariablesTab.vue"),
);
const SettingsTab = defineAsyncComponent(
  () => import("./components/layout/SettingsTab.vue"),
);
const ExportSidebar = defineAsyncComponent(
  () => import("./components/layout/ExportSidebar.vue"),
);
const LeftSidebar = defineAsyncComponent(
  () => import("./components/layout/LeftSidebar.vue"),
);
const FlowsPanel = defineAsyncComponent(
  () => import("./components/left-sidebar/FlowsPanel.vue"),
);
const TerminalPanel = defineAsyncComponent(
  () => import("./components/layout/TerminalPanel.vue"),
);
const GitDiffTab = defineAsyncComponent(
  () => import("./components/layout/GitDiffTab.vue"),
);
const GitHistoryTab = defineAsyncComponent(
  () => import("./components/layout/GitHistoryTab.vue"),
);
const GitFileEditorTab = defineAsyncComponent(
  () => import("./components/layout/GitFileEditorTab.vue"),
);
const MarkdownEditorTab = defineAsyncComponent(
  () => import("./components/layout/MarkdownEditorTab.vue"),
);
const WebSocketPanel = defineAsyncComponent(
  () => import("./components/protocols/WebSocketPanel.vue"),
);
const SocketIoPanel = defineAsyncComponent(
  () => import("./components/protocols/SocketIoPanel.vue"),
);
const GraphQLPanel = defineAsyncComponent(
  () => import("./components/protocols/GraphQLPanel.vue"),
);
const GrpcPanel = defineAsyncComponent(
  () => import("./components/protocols/GrpcPanel.vue"),
);
const MqttPanel = defineAsyncComponent(
  () => import("./components/protocols/MqttPanel.vue"),
);
const EventStreamPanel = defineAsyncComponent(
  () => import("./components/protocols/EventStreamPanel.vue"),
);
const DocumentationView = defineAsyncComponent(
  () => import("./components/layout/DocumentationView.vue"),
);

const {
  tabs,
  activeTabId,
  activeTab,
  addNewTab,
  closeTab,
  getTabLabel,
  renameTab,
  duplicateTab,
  closeTabsExcept,
  closeTabsToLeft,
  closeTabsToRight,
  moveTab,
  reorderTabs,
  workspaces,
  activeWorkspaceId,
  environments,
  activeEnvId,
  handleCreateWorkspace,
  handleDeleteWorkspace,
  handleCreateFolder,
  handleDeleteFolder,
  handleCreateRequest,
  handleImportWorkspace,
  handleDeleteRequest,
  openFlow,
  handleSaveTabToCollection,
  handleSaveMultipleTabsToCollection,
  canSaveToCollection,
  canSaveMultipleToCollection,
  clearHistory,
  removeHistoryItem,
  history,
  handleSend,
  runPostRequestScript,
  saveRequestToFile,
  saveMultipleRequestsToFile,
  openRequestFile,
  isSidebarOpen,
  isLeftSidebarOpen,
  leftSidebarTab,
  onSelectHistory,
  onOpenSavedRequest,
  openRequestFromFile,
  closeAllTabs,
  handleSaveRequest,
  activeRun,
} = useAppState();
const workspaceProjectSync = useWorkspaceProjectSync(
  workspaces,
  reloadWorkspaceProject,
);

const isCreateRequestModalOpen = ref(false);
const isPasteRequestModalOpen = ref(false);
const fileRecoveryIssues = ref<PersistedFileSession[]>([]);
const activeWorkspaceGitStatus = ref<{
  workspaceId: string;
  isRepository: boolean;
  branch: string;
} | null>(null);
const isGitCloneModalOpen = ref(false);
const hasActiveGitRepository = computed(
  () =>
    activeWorkspaceGitStatus.value?.workspaceId === activeWorkspaceId.value &&
    activeWorkspaceGitStatus.value.isRepository,
);
let activeWorkspaceGitStatusRequestId = 0;

function openGitCloneModal() {
  if (!isDesktopRuntime()) {
    alert(t("git.webUnavailable"));
    return;
  }
  isGitCloneModalOpen.value = true;
}

function openGitHistory(payload: { workspaceId: string; rootPath: string }) {
  const existingTab = tabs.value.find(
    (tab) => tab.gitHistory?.workspaceId === payload.workspaceId,
  );
  if (existingTab?.gitHistory) {
    existingTab.gitHistory.rootPath = payload.rootPath;
    gitHistoryRefreshKey.value += 1;
    activeTabId.value = existingTab.id;
    return;
  }
  addNewTab({
    name: t("git.historyTitle"),
    method: "GET",
    protocol: "http",
    workspaceId: payload.workspaceId,
    gitHistory: payload,
  });
}

function openGitFileHistory(payload: {
  workspaceId: string;
  rootPath: string;
  path: string;
}) {
  const existingTab = tabs.value.find(
    (tab) =>
      tab.gitFileHistory?.workspaceId === payload.workspaceId &&
      tab.gitFileHistory.path === payload.path,
  );
  if (existingTab?.gitFileHistory) {
    existingTab.gitFileHistory.rootPath = payload.rootPath;
    gitHistoryRefreshKey.value += 1;
    activeTabId.value = existingTab.id;
    return;
  }
  addNewTab({
    name: `${t("git.fileHistory")}: ${payload.path.split("/").pop()}`,
    method: "GET",
    protocol: "http",
    workspaceId: payload.workspaceId,
    gitFileHistory: payload,
  });
}

function uniqueWorkspaceName(name: string) {
  const baseName = name.trim() || "Git Workspace";
  let candidate = baseName;
  let suffix = 2;
  const existingNames = new Set(
    workspaces.value.map((workspace) => workspace.name.trim().toLowerCase()),
  );
  while (existingNames.has(candidate.toLowerCase())) {
    candidate = `${baseName} (${suffix})`;
    suffix += 1;
  }
  return candidate;
}

async function handleGitRepositoryCloned(payload: {
  path: string;
  name: string;
}) {
  try {
    const files = await invoke<Array<{ path: string; isDirectory: boolean }>>(
      "git_workspace_list_files",
      { rootPath: payload.path },
    );
    const hasManifest = files.some(
      (file) => file.path === "workspace.cwsk" && !file.isDirectory,
    );

    if (hasManifest) {
      try {
        const importedWorkspace = await loadWorkspaceProject(payload.path);
        if (
          workspaces.value.some(
            (workspace) => workspace.id === importedWorkspace.id,
          )
        ) {
          const originalWorkspaceId = importedWorkspace.id;
          const clonedWorkspaceId = `ws-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
          await invoke("git_workspace_rebind_project", {
            rootPath: payload.path,
            expectedWorkspaceId: originalWorkspaceId,
            newWorkspaceId: clonedWorkspaceId,
          });
          importedWorkspace.id = clonedWorkspaceId;
        }
        handleImportWorkspace(importedWorkspace);
        await refreshActiveWorkspaceGitStatus();
        return;
      } catch (error) {
        console.error(
          "Unable to load the cloned Carteiro workspace manifest.",
          error,
        );
        const workspaceName = uniqueWorkspaceName(payload.name);
        if (!handleCreateWorkspace(workspaceName)) {
          throw new Error(
            "Unable to create a workspace for the cloned repository.",
          );
        }
        const workspace = workspaces.value.find(
          (item) => item.id === activeWorkspaceId.value,
        );
        if (!workspace)
          throw new Error("The new workspace could not be found.");
        workspace.projectPath = payload.path;
        workspace.projectPathSelected = true;
        workspace.projectInitialized = true;
        await refreshActiveWorkspaceGitStatus();
        alert(
          `The repository was cloned and remains available in Git, but Carteiro could not safely load or link its workspace.cwsk: ${String(error)}`,
        );
        return;
      }
    }

    const workspaceName = uniqueWorkspaceName(payload.name);
    if (!handleCreateWorkspace(workspaceName)) {
      throw new Error(
        "Unable to create a workspace for the cloned repository.",
      );
    }
    const workspace = workspaces.value.find(
      (item) => item.id === activeWorkspaceId.value,
    );
    if (!workspace) throw new Error("The new workspace could not be found.");
    workspace.projectPath = payload.path;
    workspace.projectPathSelected = true;
    workspace.projectInitialized = false;
    try {
      await syncWorkspaceProject(workspace);
      workspace.projectInitialized = true;
    } catch (error) {
      console.error(
        "The cloned repository is connected, but project files could not be initialized.",
        error,
      );
      alert(
        `The repository was cloned and connected, but Carteiro could not initialize its workspace files: ${String(error)}`,
      );
    }
    await refreshActiveWorkspaceGitStatus();
  } catch (error) {
    console.error(
      "Unable to create a workspace from the cloned Git repository.",
      error,
    );
    alert(
      `The repository was cloned, but Carteiro could not connect it to a workspace: ${String(error)}`,
    );
  }
}

function openGitFile(payload: {
  workspaceId: string;
  rootPath: string;
  path: string;
  content: string;
}) {
  const fileName = payload.path.split("/").pop() || payload.path;
  if (fileName.toLocaleLowerCase().endsWith(".md")) {
    openMarkdownFile({
      workspaceId: payload.workspaceId,
      rootPath: payload.rootPath,
      fileName,
      path: payload.path,
      contents: payload.content,
    });
    return;
  }

  const match = fileName.match(/^(.*)\.(creq|cflow|cenv)$/i);
  if (match) {
    const [, fileToken, extension] = match;
    const workspace = workspaces.value.find(
      (item) => item.id === payload.workspaceId,
    );
    if (!workspace) {
      console.error(
        `Cannot open ${payload.path}: its workspace is no longer available.`,
      );
      return;
    }
    const pathToken = (value: string) =>
      value.replace(/[^a-zA-Z0-9_-]/g, "_") || "item";
    activeWorkspaceId.value = workspace.id;

    if (extension.toLowerCase() === "creq") {
      const request = workspace.requests.find(
        (item) => pathToken(item.id) === fileToken,
      );
      if (!request) {
        console.error(
          `Cannot find the workspace request associated with ${payload.path}.`,
        );
        return;
      }
      onOpenSavedRequest(request);
      return;
    }
    if (extension.toLowerCase() === "cflow") {
      const flow = workspace.flows?.find(
        (item) => pathToken(item.id) === fileToken,
      );
      if (!flow) {
        console.error(
          `Cannot find the workspace flow associated with ${payload.path}.`,
        );
        return;
      }
      openFlow(flow.id);
      return;
    }
    const projectEnvironment = workspace.environments.find(
      (item) => pathToken(item.id) === fileToken,
    );
    if (!projectEnvironment) {
      console.error(
        `Cannot find the workspace environment associated with ${payload.path}.`,
      );
      return;
    }
    const environment = globalEnvironments.value.find(
      (item) => item.id === projectEnvironment.id,
    );
    if (environment) Object.assign(environment, projectEnvironment);
    else globalEnvironments.value.push(projectEnvironment);
    openEnvironmentVariables(projectEnvironment.id);
    return;
  }

  const existingTab = tabs.value.find(
    (tab) =>
      tab.gitFileEditor?.workspaceId === payload.workspaceId &&
      tab.gitFileEditor.path === payload.path,
  );
  const readOnly =
    fileName.toLocaleLowerCase() === "workspace.cwsk" ||
    [".carteiro-files.json", "carteiro-files.json"].includes(
      fileName.toLocaleLowerCase(),
    );
  if (existingTab?.gitFileEditor) {
    existingTab.gitFileEditor.rootPath = payload.rootPath;
    existingTab.gitFileEditor.readOnly = readOnly;
    if (existingTab.gitFileEditor.contents === undefined) {
      existingTab.gitFileEditor.contents = payload.content;
    }
    activeTabId.value = existingTab.id;
    return;
  }
  addNewTab({
    name: payload.path,
    method: "GET",
    protocol: "http",
    workspaceId: payload.workspaceId,
    gitFileEditor: {
      workspaceId: payload.workspaceId,
      rootPath: payload.rootPath,
      path: payload.path,
      contents: payload.content,
      readOnly,
    },
  });
}

function renameGitFile(payload: {
  workspaceId: string;
  oldPath: string;
  newPath: string;
}) {
  for (const tab of tabs.value) {
    const file = tab.gitFileEditor;
    if (
      file?.workspaceId !== payload.workspaceId ||
      (file.path !== payload.oldPath &&
        !file.path.startsWith(`${payload.oldPath}/`))
    ) {
      continue;
    }
    file.path = `${payload.newPath}${file.path.slice(payload.oldPath.length)}`;
    tab.name = file.path;
  }
}

async function reloadWorkspaceAfterGitFileSave(payload: {
  workspaceId: string;
  path: string;
}) {
  const workspace = workspaces.value.find(
    (item) => item.id === payload.workspaceId,
  );
  if (!workspace?.projectPath) return;
  try {
    const loadedWorkspace = await loadWorkspaceProject(workspace.projectPath);
    loadedWorkspace.id = workspace.id;
    reloadWorkspaceProject(loadedWorkspace);
    workspaceProjectSync.markWorkspaceLoaded(
      workspace.id,
      workspace.projectPath,
    );
    for (const environment of loadedWorkspace.environments) {
      const globalEnvironment = globalEnvironments.value.find(
        (item) => item.id === environment.id,
      );
      if (globalEnvironment) Object.assign(globalEnvironment, environment);
      else globalEnvironments.value.push(environment);
    }
  } catch (error) {
    console.error(
      `Unable to reload workspace after saving ${payload.path}.`,
      error,
    );
    alert(
      `The file was saved, but Carteiro could not reload the workspace data: ${String(error)}`,
    );
  }
  await refreshActiveWorkspaceGitStatus();
}

function openCreateRequestModal() {
  isCreateRequestModalOpen.value = true;
}

function uniqueEnvironmentCopyName(name: string) {
  const baseName = `${name.trim() || "Imported Environment"} Copy`;
  let candidate = baseName;
  let suffix = 2;
  const existingNames = new Set(
    globalEnvironments.value.map((environment) =>
      environment.name.trim().toLowerCase(),
    ),
  );
  while (existingNames.has(candidate.toLowerCase())) {
    candidate = `${baseName} ${suffix}`;
    suffix += 1;
  }
  return candidate;
}

async function openDocumentationFileCopy(payload: {
  fileName: string;
  contents: string;
  dependencyWorkspaceContents?: string;
}) {
  try {
    const parsed = JSON.parse(payload.contents);
    const extension = payload.fileName.split(".").pop()?.toLowerCase();

    if (extension === "creq") {
      const requests = Array.isArray(parsed?.requests)
        ? parsed.requests
        : parsed?.request
          ? [parsed.request]
          : [];
      if (
        !requests.length ||
        requests.some(
          (request: unknown) =>
            !request ||
            typeof request !== "object" ||
            !("method" in request) ||
            typeof request.method !== "string" ||
            !("url" in request) ||
            typeof request.url !== "string",
        )
      ) {
        throw new Error("The request example does not contain valid requests.");
      }

      for (const request of requests) {
        addNewTab({
          name: request.name || parsed.name || "Example Request",
          method: request.method || "GET",
          protocol: request.protocol || "http",
          workspaceId: activeWorkspaceId.value,
          protocolConfig: request.protocolConfig
            ? JSON.parse(JSON.stringify(request.protocolConfig))
            : undefined,
          url: request.url || "",
          queryParams: request.queryParams
            ? JSON.parse(JSON.stringify(request.queryParams))
            : [],
          headerParams: request.headerParams
            ? JSON.parse(JSON.stringify(request.headerParams))
            : [],
          auth: request.auth
            ? JSON.parse(JSON.stringify(request.auth))
            : { type: "none" },
          reqBody: request.body || request.reqBody || "",
          preRequestScript: request.preRequestScript || "",
          testScript: request.testScript || "",
          postRequestScript: request.postRequestScript || "",
        });
      }
      return;
    }

    if (extension === "cwsk") {
      if (
        !parsed?.name ||
        !Array.isArray(parsed.folders) ||
        !Array.isArray(parsed.requests)
      ) {
        throw new Error("The workspace example is invalid.");
      }
      await handleWorkspaceImport({
        ...parsed,
        environments: Array.isArray(parsed.environments)
          ? parsed.environments
          : [],
        flows: Array.isArray(parsed.flows) ? parsed.flows : [],
      } as Workspace);
      return;
    }

    if (extension === "cenv") {
      if (!parsed || typeof parsed !== "object") {
        throw new Error("The environment example is invalid.");
      }
      const environment = importEnvironment(
        parsed,
        uniqueEnvironmentCopyName(parsed.name || "Example Environment"),
      );
      if (!environment) {
        throw new Error("The environment example could not be imported.");
      }
      openEnvironmentVariables(environment.id);
      return;
    }

    if (extension === "cflw" || extension === "cflow") {
      if (
        !parsed?.name ||
        !Array.isArray(parsed.steps) ||
        !parsed.steps.every((step: unknown) => {
          if (!step || typeof step !== "object") return false;
          const candidate = step as { id?: unknown; requestId?: unknown };
          return (
            typeof candidate.id === "string" &&
            typeof candidate.requestId === "string"
          );
        })
      ) {
        throw new Error("The flow example is invalid.");
      }
      let workspace = workspaces.value.find(
        (item) => item.id === activeWorkspaceId.value,
      );
      if (!workspace) throw new Error("No active workspace is available.");
      const containsFlowRequests = (candidate: Workspace) =>
        parsed.steps.every((step: { requestId: string }) =>
          candidate.requests.some((request) => request.id === step.requestId),
        );
      if (!containsFlowRequests(workspace)) {
        const existingWorkspace = workspaces.value.find(containsFlowRequests);
        if (existingWorkspace) {
          workspace = existingWorkspace;
          activeWorkspaceId.value = workspace.id;
        } else if (payload.dependencyWorkspaceContents) {
          const dependencyWorkspace = JSON.parse(
            payload.dependencyWorkspaceContents,
          );
          if (
            !dependencyWorkspace.name ||
            !Array.isArray(dependencyWorkspace.requests) ||
            !Array.isArray(dependencyWorkspace.folders) ||
            !containsFlowRequests(dependencyWorkspace)
          ) {
            throw new Error("The flow dependency workspace is invalid.");
          }
          const imported = await handleWorkspaceImport(dependencyWorkspace);
          if (!imported) return;
          workspace = imported;
        } else {
          throw new Error(
            "Import the Flow Runner protocol tests workspace before opening this flow.",
          );
        }
      }
      const existingFlow = workspace.flows?.find(
        (flow) => flow.id === parsed.id,
      );
      if (existingFlow) {
        openFlow(existingFlow.id);
        return;
      }
      const flow: Flow = {
        ...parsed,
        id: `flow-example-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: `${parsed.name} (Example)`,
        updatedAt: Date.now(),
      };
      workspace.flows = [...(workspace.flows || []), flow];
      openFlow(flow.id);
      return;
    }

    throw new Error(`Unsupported documentation file: ${payload.fileName}`);
  } catch (error) {
    console.error("Unable to open a documentation example copy.", error);
    alert(
      error instanceof Error
        ? error.message
        : "Unable to open the selected documentation example.",
    );
  }
}

function handleConfirmCreateRequest(payload: {
  name: string;
  method: import("./types/http").HttpMethod;
  protocol: import("./types/protocol").ProtocolType;
}) {
  addNewTab({
    name: payload.name,
    method: payload.method,
    protocol: payload.protocol,
    url: "",
  });
}

const {
  activeEnvironment,
  environments: globalEnvironments,
  activeEnvId: globalActiveEnvId,
  deleteEnvironment,
  importEnvironment,
} = useEnvironments();
const activeEnvVariables = computed<Record<string, string>>(() =>
  Object.fromEntries(
    (activeEnvironment.value?.variables || [])
      .filter((variable) => variable.enabled !== false && variable.key.trim())
      .map((variable) => [variable.key.trim(), variable.value ?? ""]),
  ),
);
const {
  openModal,
  openDeleteActive,
  openDeleteById,
  exportActiveEnvironment,
  exportEnvironmentById,
  cycleEnvironment,
  importEnvironmentFromFile,
} = useEnvironmentActions();

const {
  flows,
  flowToDelete,
  createFlow,
  importFlow,
  exportFlowById,
  promptDeleteFlow,
  cancelDeleteFlow,
  confirmDeleteFlow,
} = useFlowActions({ workspaces, activeWorkspaceId, tabs, openFlow, closeTab });

const activeFlowCode = computed(() => {
  const tab = activeTab.value;
  if (!tab?.flowId) return null;
  const workspace =
    workspaces.value.find(
      (item) => item.id === (tab.workspaceId || activeWorkspaceId.value),
    ) ||
    workspaces.value.find((item) =>
      item.flows?.some((flow) => flow.id === tab.flowId),
    );
  const flow = workspace?.flows?.find((item) => item.id === tab.flowId);
  if (!workspace || !flow) return null;

  const requests: Array<
    (typeof workspace.requests)[number] & { flowStepNumber: number }
  > = [];
  const missingRequestIds: string[] = [];
  flow.steps.forEach((step, index) => {
    const request = workspace.requests.find(
      (item) => item.id === step.requestId,
    );
    if (request) requests.push({ ...request, flowStepNumber: index + 1 });
    else missingRequestIds.push(step.requestId);
  });
  return { flow, requests, missingRequestIds };
});
// Conectando com as ações e estados compartilhados do workspace
const {
  isCreateWorkspaceModalOpen,
  workspaceToDelete,
  promptDeleteWorkspace,
  cancelDeleteWorkspace,
} = useWorkspaceActions();

const { themeMode, setTheme } = useAppTheme();
const { t, locale, setLocale, nativeMenuLabels } = useI18n();
const isAppReady = ref(!isDesktopRuntime());
const isAppLoadingVisible = ref(isDesktopRuntime());
const loadingProgress = ref(15);
const loadingStatusText = computed(() => t("app.loading"));
const {
  memoryUsage,
  cpuUsage,
  storageUsage,
  processId,
  runtimeSeconds,
  formatBytes,
} = useSystemMetrics();

const pendingImportRenames = ref<{
  workspaceName: string;
  workspaceNameConflict: boolean;
  existingWorkspaceNames: string[];
  environmentNames: string[];
  conflictingEnvironments: { index: number; name: string }[];
  existingEnvironmentNames: string[];
  resolve: (
    value: {
      workspaceName: string;
      environmentNames: Record<number, string>;
    } | null,
  ) => void;
} | null>(null);

function requestImportRenames(details: {
  workspaceName: string;
  workspaceNameConflict: boolean;
  existingWorkspaceNames: string[];
  environmentNames: string[];
  conflictingEnvironments: { index: number; name: string }[];
  existingEnvironmentNames: string[];
}): Promise<{
  workspaceName: string;
  environmentNames: Record<number, string>;
} | null> {
  return new Promise((resolve) => {
    pendingImportRenames.value?.resolve(null);
    pendingImportRenames.value = { ...details, resolve };
  });
}

function finishImportRenames(
  value: {
    workspaceName: string;
    environmentNames: Record<number, string>;
  } | null,
) {
  const pending = pendingImportRenames.value;
  if (!pending) return;
  pendingImportRenames.value = null;
  pending.resolve(value);
}

const pendingDuplicateNames = ref<{
  duplicates: DuplicateNameEntry[];
  allEntries: DuplicateNameEntry[];
} | null>(null);

function collectNamedEntities(): DuplicateNameEntry[] {
  const entries: DuplicateNameEntry[] = workspaces.value.map((workspace) => ({
    key: `workspace:${workspace.id}`,
    id: workspace.id,
    kind: "workspace",
    name: workspace.name,
  }));
  const environmentById = new Map<string, DuplicateNameEntry>();

  for (const environment of globalEnvironments.value) {
    environmentById.set(environment.id, {
      key: `environment:${environment.id}`,
      id: environment.id,
      kind: "environment",
      name: environment.name,
    });
  }
  for (const workspace of workspaces.value) {
    for (const environment of workspace.environments ?? []) {
      if (!environmentById.has(environment.id)) {
        environmentById.set(environment.id, {
          key: `environment:${environment.id}`,
          id: environment.id,
          kind: "environment",
          name: environment.name,
        });
      }
    }
  }

  return [...entries, ...environmentById.values()];
}

function findDuplicateNameEntries(entries: DuplicateNameEntry[]) {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const key = `${entry.kind}:${entry.name.trim().toLowerCase()}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return entries.filter(
    (entry) =>
      counts.get(`${entry.kind}:${entry.name.trim().toLowerCase()}`)! > 1,
  );
}

watch(
  () => {
    const entries = collectNamedEntities();
    return {
      signature: entries.map((entry) => `${entry.key}:${entry.name}`).join("|"),
      importModalOpen: pendingImportRenames.value !== null,
    };
  },
  ({ importModalOpen }) => {
    if (importModalOpen) return;
    const allEntries = collectNamedEntities();
    const duplicates = findDuplicateNameEntries(allEntries);
    pendingDuplicateNames.value = duplicates.length
      ? { duplicates, allEntries }
      : null;
  },
  { immediate: true, flush: "post" },
);

function applyDuplicateNameRenames(names: Record<string, string>) {
  const duplicates = pendingDuplicateNames.value?.duplicates ?? [];
  for (const entry of duplicates) {
    const name = names[entry.key]?.trim();
    if (!name) continue;
    if (entry.kind === "workspace") {
      const workspace = workspaces.value.find((item) => item.id === entry.id);
      if (workspace) workspace.name = name;
      continue;
    }

    const globalEnvironment = globalEnvironments.value.find(
      (item) => item.id === entry.id,
    );
    if (globalEnvironment) globalEnvironment.name = name;
    for (const workspace of workspaces.value) {
      const environment = workspace.environments?.find(
        (item) => item.id === entry.id,
      );
      if (environment) environment.name = name;
    }
  }
  pendingDuplicateNames.value = null;
}

const {
  importWorkspaceFromFile: triggerImportFromHeader,
  exportActiveWorkspace: triggerExportWorkspaceFromHeader,
  exportWorkspaceById: triggerExportWorkspaceById,
  handleWorkspaceImport,
  removeWorkspaceFromMemory,
} = useWorkspaceFileHandler({
  workspaces,
  tabs,
  closeTab,
  activeWorkspaceId,
  environments,
  activeEnvId,
  importWorkspace: handleImportWorkspace,
  requestImportRenames,
});

let unlistenNativeMenu: UnlistenFn | undefined;
const { syncNativeShortcuts } = useShortcuts();

function handleLinuxMenuShortcut(event: KeyboardEvent) {
  if (
    !navigator.platform.toLowerCase().includes("linux") ||
    !event.ctrlKey ||
    event.repeat
  ) {
    return;
  }
  const definition = shortcutDefinitions.find((item) =>
    matchesShortcut(getShortcutBinding(item.id, "linux"), event),
  );
  if (!definition) return;
  event.preventDefault();
  void emit("native-menu", definition.action).catch((error) => {
    console.error("Unable to run the application menu shortcut.", error);
  });
}

function comparableUrl(tab: {
  url: string;
  queryParams?: Array<{ key: string; value: string; enabled: boolean }>;
}) {
  try {
    const url = new URL(tab.url);
    tab.queryParams?.forEach((param) => {
      if (param.enabled && param.key.trim()) {
        url.searchParams.append(param.key.trim(), param.value || "");
      }
    });
    url.hash = "";
    url.searchParams.sort();
    return url.toString();
  } catch {
    return tab.url.trim();
  }
}

function comparableBody(body: string) {
  try {
    return JSON.stringify(JSON.parse(body));
  } catch {
    return body.trim();
  }
}

function comparableHeaders(tab: Parameters<typeof getEffectiveHeaders>[0]) {
  return Object.entries(getEffectiveHeaders(tab))
    .map(([key, value]) => [key.toLowerCase(), value.trim()] as const)
    .sort(([keyA, valueA], [keyB, valueB]) =>
      keyA === keyB ? valueA.localeCompare(valueB) : keyA.localeCompare(keyB),
    );
}

function openPastedRequest(parsed: ParsedRequestCode) {
  const { request } = parsed;
  const existingTab = tabs.value.find(
    (tab) =>
      !tab.environmentId &&
      !tab.flowId &&
      tab.method === request.method &&
      comparableUrl(tab) === comparableUrl(request) &&
      comparableBody(tab.reqBody) === comparableBody(request.reqBody) &&
      JSON.stringify(comparableHeaders(tab)) ===
        JSON.stringify(comparableHeaders(request)),
  );
  if (existingTab) {
    activeTabId.value = existingTab.id;
  } else {
    addNewTab({
      name: "Pasted Request",
      workspaceId: activeWorkspaceId.value,
      method: request.method,
      url: request.url,
      reqBody: request.reqBody,
      headerParams: request.headerParams,
      queryParams: request.queryParams,
      auth: { type: "none" },
    });
  }
  isPasteRequestModalOpen.value = false;
}

function registerRecoveredRequestSession(
  session: PersistedFileSession,
  recoveredTabs: typeof tabs.value,
) {
  registerFileSession({
    id: session.id,
    path: session.path,
    kind: "request",
    autoSave: session.autoSave,
    relatedIds: recoveredTabs.map((tab) => tab.id),
    isOpen: () => recoveredTabs.some((tab) => tabs.value.includes(tab)),
    removeFromMemory: () => {
      recoveredTabs.forEach((tab) => closeTab(tab.id));
    },
    source: () =>
      recoveredTabs.map((tab) => ({
        name: tab.name,
        method: tab.method,
        url: tab.url,
        queryParams: tab.queryParams,
        headerParams: tab.headerParams,
        auth: tab.auth,
        body: tab.reqBody,
        preRequestScript: tab.preRequestScript,
        testScript: tab.testScript,
        postRequestScript: tab.postRequestScript,
      })),
    serialize: () => {
      const requests = recoveredTabs.map((tab) => ({
        name: tab.name,
        method: tab.method,
        url: tab.url,
        queryParams: tab.queryParams,
        headerParams: tab.headerParams,
        auth: tab.auth,
        body: tab.reqBody,
        preRequestScript: tab.preRequestScript || "",
        testScript: tab.testScript || "",
        postRequestScript: tab.postRequestScript || "",
      }));
      return JSON.stringify(
        requests.length === 1
          ? {
              version: "1.0",
              savedAt: new Date().toISOString(),
              name: requests[0].name,
              request: requests[0],
            }
          : { version: "1.0", savedAt: new Date().toISOString(), requests },
        null,
        2,
      );
    },
  });
}

function removeRecoveredFlow(session: PersistedFileSession) {
  const workspace = workspaces.value.find(
    (item) => item.id === session.workspaceId,
  );
  if (workspace) {
    workspace.flows = workspace.flows?.filter(
      (flow) => flow.id !== session.entityId,
    );
  }
  tabs.value
    .filter((tab) => tab.flowId === session.entityId)
    .forEach((tab) => closeTab(tab.id));
  if (session.entityId) unregisterFileSessionsByOwner(session.entityId);
}

function discardRecoveredStructure(session: PersistedFileSession) {
  if (session.kind === "request") {
    session.relatedIds?.forEach((id) => closeTab(id));
  } else if (session.kind === "workspace" && session.entityId) {
    if (!removeWorkspaceFromMemory(session.entityId)) {
      alert("The workspace could not be removed from application memory.");
      return false;
    }
  } else if (session.kind === "environment" && session.entityId) {
    deleteEnvironment(session.entityId);
  } else if (session.kind === "flow") {
    removeRecoveredFlow(session);
  }
  forgetPersistedFileSession(session.id);
  fileRecoveryIssues.value = fileRecoveryIssues.value.filter(
    (item) => item.id !== session.id,
  );
  return true;
}

function keepRecoveredStructure(session: PersistedFileSession) {
  forgetPersistedFileSession(session.id);
  fileRecoveryIssues.value = fileRecoveryIssues.value.filter(
    (item) => item.id !== session.id,
  );
}

async function restorePersistedFileSessions() {
  if (!pendingFileSessionRecoveries.value.length) return;

  for (const session of [...pendingFileSessionRecoveries.value]) {
    try {
      const fileContent = await readTextFile(session.path);
      const fileData = JSON.parse(fileContent);

      if (session.kind === "request") {
        const fileRequests: Array<Record<string, any>> = Array.isArray(
          fileData.requests,
        )
          ? fileData.requests
          : fileData.request
            ? [fileData.request]
            : [];
        if (!fileRequests.length) throw new Error("Request file is empty.");
        let recoveredTabs: Tab[] = (session.relatedIds || [])
          .map((id) => tabs.value.find((tab) => tab.id === id))
          .filter((tab): tab is Tab => Boolean(tab));
        if (!recoveredTabs.length) {
          recoveredTabs = fileRequests.map((request) =>
            addNewTab({
              name: request.name || fileData.name || "Recovered Request",
              method: request.method || "GET",
              url: request.url || "",
              queryParams: request.queryParams || [],
              headerParams: request.headerParams || [],
              auth: request.auth || { type: "none" },
              reqBody: request.body || "",
              preRequestScript: request.preRequestScript || "",
              testScript: request.testScript || "",
              postRequestScript: request.postRequestScript || "",
            }),
          );
        }
        registerRecoveredRequestSession(session, recoveredTabs);
      } else if (session.kind === "workspace") {
        if (
          !fileData.name ||
          !Array.isArray(fileData.folders) ||
          !Array.isArray(fileData.requests)
        ) {
          throw new Error("Workspace file is invalid.");
        }
        let workspace: Workspace | undefined = workspaces.value.find(
          (item) => item.id === session.entityId,
        );
        if (!workspace) {
          if (!session.entityId)
            throw new Error("Workspace identity is missing.");
          const recoveredWorkspace: Workspace = {
            ...fileData,
            id: session.entityId,
            environments: Array.isArray(fileData.environments)
              ? fileData.environments
              : [],
            flows: Array.isArray(fileData.flows) ? fileData.flows : [],
          };
          workspace = recoveredWorkspace;
          workspaces.value.push(recoveredWorkspace);
        }
        if (!workspace) throw new Error("Workspace could not be recovered.");
        registerWorkspaceFileSession(
          workspace,
          session.path,
          session.autoSave,
          () => removeWorkspaceFromMemory(workspace!.id),
        );
      } else if (session.kind === "environment") {
        if (!fileData.name || !Array.isArray(fileData.variables)) {
          throw new Error("Environment file is invalid.");
        }
        let environment: Environment | undefined =
          globalEnvironments.value.find((item) => item.id === session.entityId);
        if (!environment) {
          if (!session.entityId)
            throw new Error("Environment identity is missing.");
          environment = {
            id: session.entityId,
            name: fileData.name,
            variables: fileData.variables.map(
              (variable: any, index: number) => ({
                id: variable.id || `recovered-variable-${index}`,
                ...variable,
              }),
            ),
          };
          globalEnvironments.value.push(environment);
        }
        registerEnvironmentFileSession(
          environment,
          session.path,
          session.autoSave,
        );
      } else {
        if (!fileData.id || !fileData.name || !Array.isArray(fileData.steps)) {
          throw new Error("Flow file is invalid.");
        }
        let workspace: Workspace | undefined = workspaces.value.find(
          (item) => item.id === session.workspaceId,
        );
        if (!workspace) {
          workspace = workspaces.value.find((item) =>
            item.flows?.some((flow) => flow.id === session.entityId),
          );
        }
        if (!workspace) throw new Error("Flow workspace is not available.");
        let flow: Flow | undefined = workspace.flows?.find(
          (item) => item.id === session.entityId,
        );
        if (!flow) {
          if (!session.entityId) throw new Error("Flow identity is missing.");
          const recoveredFlow: Flow = { ...fileData, id: session.entityId };
          flow = recoveredFlow;
          workspace.flows = [...(workspace.flows || []), recoveredFlow];
        }
        if (!flow) throw new Error("Flow could not be recovered.");
        registerFlowFileSession(
          flow,
          session.path,
          session.autoSave,
          () => {
            removeRecoveredFlow(session);
          },
          workspace.id,
        );
        if (!tabs.value.some((tab) => tab.flowId === flow.id)) {
          openFlow(flow.id);
        }
      }

      completeFileSessionRecovery(session.id);
    } catch (error) {
      console.warn(`Unable to restore file session ${session.path}:`, error);
      fileRecoveryIssues.value.push(session);
    }
  }
}

const isAboutOpen = ref(false);
const isCookieManagerOpen = ref(false);
const isTerminalOpen = ref(false);
const isTerminalInitialized = ref(false);
type GitLogLevel = "trace" | "debug" | "info" | "warn" | "error" | "off";
type GitOutputEntry = {
  id: string;
  timestamp: number;
  level: Exclude<GitLogLevel, "off">;
  command: string;
  message: string;
};

function getStoredGitLogLevel(): GitLogLevel {
  try {
    const stored = localStorage.getItem("carteiro:git-log-level");
    return stored &&
      ["trace", "debug", "info", "warn", "error", "off"].includes(stored)
      ? (stored as GitLogLevel)
      : "info";
  } catch (error) {
    console.warn("Unable to read the Git log level preference:", error);
    return "info";
  }
}

const activeBottomPanel = ref<
  "terminal" | "performance" | "console" | "git-output"
>(isDesktopRuntime() ? "terminal" : "console");
const gitOutputEntries = ref<GitOutputEntry[]>([]);
const gitLogLevel = ref<GitLogLevel>(getStoredGitLogLevel());
const gitActionStatus = ref<{
  message: string;
  state: "success" | "error";
} | null>(null);
const gitHistoryRefreshKey = ref(0);
let gitStatusTimeout: number | undefined;
const postRequestConsoleEntries = ref<
  Array<{ id: string; timestamp: number; requestName: string; message: string }>
>([]);
const lastLoggedPostRequestResults = new Map<string, object>();
const loggedFlowResults = new WeakSet<object>();
const observedFlowRunIds = new Set<string>();
const isAlertModalOpen = ref(false);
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
const alertMessage = ref("");
const alertTitle = ref("");

function toggleDevToolsPanel() {
  isTerminalOpen.value = !isTerminalOpen.value;
  if (isTerminalOpen.value) isTerminalInitialized.value = true;
}

function clearPostRequestConsole() {
  postRequestConsoleEntries.value = [];
}

function appendGitOutput(entry: GitOutputEntry) {
  gitOutputEntries.value = [...gitOutputEntries.value, entry].slice(-1000);
}

function clearGitOutput() {
  gitOutputEntries.value = [];
}

function updateGitLogLevel(level: GitLogLevel) {
  gitLogLevel.value = level;
  try {
    localStorage.setItem("carteiro:git-log-level", level);
  } catch (error) {
    console.warn("Unable to save the Git log level preference:", error);
  }
}

function showGitActionStatus(status: {
  message: string;
  state: "success" | "error";
}) {
  gitActionStatus.value = status;
  gitHistoryRefreshKey.value += 1;
  if (gitStatusTimeout !== undefined) window.clearTimeout(gitStatusTimeout);
  gitStatusTimeout = window.setTimeout(() => {
    gitActionStatus.value = null;
    gitStatusTimeout = undefined;
  }, 5000);
}

watch(
  tabs,
  (currentTabs) => {
    for (const tab of currentTabs) {
      const result = tab.postRequestResult;
      if (!result || lastLoggedPostRequestResults.get(tab.id) === result) {
        continue;
      }
      lastLoggedPostRequestResults.set(tab.id, result);
      for (const message of result.logs) {
        postRequestConsoleEntries.value.push({
          id: `${tab.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          timestamp: Date.now(),
          requestName: tab.name || tab.url || t("status.tab"),
          message,
        });
      }
    }
  },
  { deep: true },
);

watch(
  activeRun,
  (run) => {
    if (!run) return;

    if (run.runId && (run.status === "running" || run.status === "paused")) {
      observedFlowRunIds.add(run.runId);
    }
    if (!run.runId || !observedFlowRunIds.has(run.runId)) return;

    for (const result of run.results) {
      if (loggedFlowResults.has(result)) continue;
      loggedFlowResults.add(result);

      const workspace = workspaces.value.find((item) =>
        item.flows?.some((flow) => flow.id === run.flowId),
      );
      const flow = workspace?.flows?.find((item) => item.id === run.flowId);
      const request = workspace?.requests.find(
        (item) => item.id === result.requestId,
      );
      const logs = result.postRequestResult?.logs || [];
      for (const message of logs) {
        postRequestConsoleEntries.value.push({
          id: `${run.flowId}-${result.stepId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          timestamp: Date.now(),
          requestName: `${flow?.name || "Flow"} · ${request?.name || result.stepId}`,
          message,
        });
      }
    }
    if (run.status === "completed" || run.status === "stopped") {
      observedFlowRunIds.delete(run.runId);
    }
  },
  { deep: true, flush: "sync" },
);

const requestStatus = computed(() => {
  if (activeRun.value) {
    if (activeRun.value.status === "running") {
      return { label: t("status.flowRunning"), state: "loading" };
    }
    if (activeRun.value.status === "paused") {
      return { label: t("status.flowPaused"), state: "loading" };
    }
    if (activeRun.value.status === "completed") {
      return { label: t("status.runCompleted"), state: "success" };
    }
    if (activeRun.value.status === "stopped") {
      return { label: t("status.runStopped"), state: "error" };
    }
  }

  if (
    activeTab.value?.loading ||
    activeTab.value?.progressState === "loading"
  ) {
    return { label: t("status.sending"), state: "loading" };
  }
  if (activeTab.value?.progressState === "error" || activeTab.value?.errorMsg) {
    return { label: t("status.failed"), state: "error" };
  }
  if (
    activeTab.value?.progressState === "success" ||
    activeTab.value?.response
  ) {
    return { label: t("status.completed"), state: "success" };
  }
  return { label: t("status.ready"), state: "ready" };
});

function executeDeleteWorkspace() {
  if (workspaceToDelete.value) {
    handleDeleteWorkspace(workspaceToDelete.value.id);
    cancelDeleteWorkspace();
  }
}

function executeCreateWorkspace(name: string) {
  if (!handleCreateWorkspace(name)) return;
  isCreateWorkspaceModalOpen.value = false;
  openCreateRequestModal();
}

function openAbout() {
  isAboutOpen.value = true;
}

function openSettingsTab() {
  addNewTab({
    name: t("settings.title"),
    isSettings: true,
  });
}

function openDocumentationTab(pageId?: string) {
  const existingTab = tabs.value.find((tab) => tab.documentation);
  if (existingTab && !pageId) {
    activeTabId.value = existingTab.id;
    return;
  }
  addNewTab({
    name: t("docs.title"),
    documentation: { pageId: pageId || "overview" },
  });
}

function openEnvironmentVariables(environmentId: string) {
  const environment = globalEnvironments.value.find(
    (item) => item.id === environmentId,
  );
  if (!environment) return;

  addNewTab({
    name: environment.name,
    environmentId: environment.id,
  });
}

function closeEnvironmentVariableTabs() {
  tabs.value
    .filter((tab) => Boolean(tab.environmentId))
    .forEach((tab) => closeTab(tab.id));
}

function selectEnvironment(environmentId: string) {
  globalActiveEnvId.value = environmentId;
  activeEnvId.value = environmentId;
}

async function deleteEnvironmentAndSyncWorkspaces(environmentId: string) {
  const linkedWorkspaces = workspaces.value.filter((workspace) =>
    workspace.environments.some(
      (environment) => environment.id === environmentId,
    ),
  );
  for (const workspace of linkedWorkspaces) {
    workspace.environments = workspace.environments.filter(
      (environment) => environment.id !== environmentId,
    );
    if (workspace.activeEnvId === environmentId) {
      workspace.activeEnvId = workspace.environments[0]?.id ?? null;
    }
  }

  tabs.value
    .filter((tab) => tab.environmentId === environmentId)
    .forEach((tab) => closeTab(tab.id));
  deleteEnvironment(environmentId);

  const failedWorkspaces: string[] = [];
  for (const workspace of linkedWorkspaces) {
    if (!workspace.projectPath || !workspace.projectInitialized) continue;
    try {
      await syncWorkspaceProject(workspace);
    } catch (error) {
      failedWorkspaces.push(workspace.name);
      console.error(
        `Environment "${environmentId}" was removed from memory, but workspace "${workspace.name}" could not be synchronized.`,
        error,
      );
    }
  }
  if (failedWorkspaces.length) {
    alert(
      `The environment was removed from Carteiro, but its Git workspace files could not be updated: ${failedWorkspaces.join(", ")}.`,
    );
  }
}

function changeEnvironment(step: 1 | -1) {
  cycleEnvironment(step);
}

function changeWorkspace(step: 1 | -1) {
  if (workspaces.value.length <= 1) return;
  const index = workspaces.value.findIndex(
    (workspace) => workspace.id === activeWorkspaceId.value,
  );
  if (index < 0) return;
  const next = index + step;
  if (next < 0 || next >= workspaces.value.length) return;
  activeWorkspaceId.value = workspaces.value[next].id;
}

function promptDeleteWorkspaceById(id: string) {
  if (workspaces.value.length <= 1) return;
  const workspace = workspaces.value.find((item) => item.id === id);
  if (workspace) promptDeleteWorkspace(workspace);
}

watch(
  globalActiveEnvId,
  (environmentId, previousEnvironmentId) => {
    if (
      previousEnvironmentId !== undefined &&
      environmentId !== previousEnvironmentId
    ) {
      closeEnvironmentVariableTabs();
    }
  },
  { flush: "sync" },
);

onMounted(async () => {
  const safetyTimeout = setTimeout(() => {
    loadingProgress.value = 100;
    isAppReady.value = true;
    isAppLoadingVisible.value = false;
  }, 500);

  try {
    loadingProgress.value = 30;
    window.addEventListener("keydown", handleLinuxMenuShortcut);
    window.addEventListener("resize", closeSidebarOnCompactViewport);
    closeSidebarOnCompactViewport();
    loadingProgress.value = 50;
    await syncNativeShortcuts();

    try {
      unlistenNativeMenu = await listen<string>("native-menu", (event) => {
        switch (event.payload) {
          case "native-menu:new-request":
            openCreateRequestModal();
            break;
          case "native-menu:paste-request":
            isPasteRequestModalOpen.value = true;
            break;
          case "native-menu:close-request":
            closeTab(activeTabId.value);
            break;
          case "native-menu:close-all-requests":
            closeAllTabs();
            break;
          case "native-menu:open-request":
            openRequestFile(openRequestFromFile, true);
            break;
          case "native-menu:save-request":
            handleSaveRequest();
            break;
          case "native-menu:save-multiple-requests":
            saveMultipleRequestsToFile(tabs.value);
            break;
          case "native-menu:save-to-collection":
            handleSaveTabToCollection(activeTabId.value);
            break;
          case "native-menu:save-multiple-to-collection":
            handleSaveMultipleTabsToCollection();
            break;
          case "native-menu:new-workspace":
            isCreateWorkspaceModalOpen.value = true;
            break;
          case "native-menu:clone-workspace-from-git":
            openGitCloneModal();
            break;
          case "native-menu:import-workspace":
            triggerImportFromHeader();
            break;
          case "native-menu:next-workspace":
            changeWorkspace(1);
            break;
          case "native-menu:previous-workspace":
            changeWorkspace(-1);
            break;
          case "native-menu:export-workspace":
            triggerExportWorkspaceFromHeader();
            break;
          case "native-menu:delete-workspace":
            if (workspaces.value.length <= 1) {
              alertTitle.value = "Cannot Delete Workspace";
              alertMessage.value =
                "You must have at least one workspace. The last workspace cannot be deleted.";
              isAlertModalOpen.value = true;
              return;
            }
            const activeWs = workspaces.value.find(
              (w) => w.id === activeWorkspaceId.value,
            );
            if (activeWs) {
              promptDeleteWorkspace(activeWs);
            }
            break;
          case "native-menu:about-carteiro":
            openAbout();
            break;
          case "native-menu:cookie-manager":
            isCookieManagerOpen.value = true;
            break;
          case "native-menu:open-documentation":
            openDocumentationTab();
            break;
          case "native-menu:release-notes":
            openDocumentationTab("release-notes");
            break;
          case "native-menu:open-settings":
            openSettingsTab();
            break;
          case "native-menu:new-environment":
            openModal("create");
            break;
          case "native-menu:add-variable":
            openModal("add-variable");
            break;
          case "native-menu:import-environment":
            importEnvironmentFromFile();
            break;
          case "native-menu:export-active-environment":
            exportActiveEnvironment();
            break;
          case "native-menu:next-environment":
            changeEnvironment(1);
            break;
          case "native-menu:previous-environment":
            changeEnvironment(-1);
            break;
          case "native-menu:delete-active-environment":
            openDeleteActive();
            break;
          case "native-menu:theme-dark":
            setTheme("dark-default");
            break;
          case "native-menu:theme-light":
            setTheme("light-default");
            break;
          case "native-menu:theme-system":
            setTheme("system");
            break;
          case "native-menu:toggle-dev-tools":
            toggleDevToolsPanel();
            break;
          case "native-menu:new-flow":
            createFlow();
            break;
          case "native-menu:import-flow":
            importFlow();
            break;
          case "native-menu:clear-history":
            clearHistory();
            break;
          default: {
            const language = event.payload.match(/^native-menu:language-(.+)$/);
            if (language) {
              setLocale(language[1] as Locale);
              break;
            }
            const [, action, id] =
              event.payload.match(/^native-menu:([a-z-]+):(.+)$/) || [];
            if (!id) break;
            if (action === "export-environment") exportEnvironmentById(id);
            else if (action === "delete-environment") openDeleteById(id);
            else if (action === "export-flow") exportFlowById(id);
            else if (action === "delete-flow") promptDeleteFlow(id);
            else if (action === "delete-history") removeHistoryItem(id);
            break;
          }
        }
      });
    } catch {
      // Web preview fallback
    }

    await nextTick();
    try {
      loadingProgress.value = 75;
      await restorePersistedFileSessions();
    } catch (error) {
      console.error("Unable to restore persisted file sessions:", error);
      fileRecoveryIssues.value = [...pendingFileSessionRecoveries.value];
    }
  } finally {
    clearTimeout(safetyTimeout);
    if (isDesktopRuntime()) {
      // Modo de teste temporário: duração de 10 segundos com progresso gradual
      const totalTestMs = 1000;
      const intervalMs = 100;
      const stepIncrement =
        (100 - loadingProgress.value) / (totalTestMs / intervalMs);
      await new Promise<void>((resolve) => {
        const timer = setInterval(() => {
          loadingProgress.value = Math.min(
            100,
            loadingProgress.value + stepIncrement,
          );
          if (loadingProgress.value >= 100) {
            clearInterval(timer);
            resolve();
          }
        }, intervalMs);
      });
    } else {
      loadingProgress.value = 100;
    }
    await nextTick();
    isAppReady.value = true;
    if (isDesktopRuntime()) {
      setTimeout(() => {
        isAppLoadingVisible.value = false;
      }, 500);
    } else {
      isAppLoadingVisible.value = false;
    }
  }
});

onUnmounted(() => {
  if (gitStatusTimeout !== undefined) window.clearTimeout(gitStatusTimeout);
  workspaceProjectSync.stop();
  window.removeEventListener("keydown", handleLinuxMenuShortcut);
  window.removeEventListener("resize", closeSidebarOnCompactViewport);
  unlistenNativeMenu?.();
});

function closeSidebarOnCompactViewport() {
  if (window.innerWidth <= 640) {
    isLeftSidebarOpen.value = false;
    isPanelsHorizontal.value = false;
  }
  isCompactViewport.value = window.innerWidth <= 640;
}

async function updateWorkspaceProjectPath(payload: {
  workspaceId: string;
  path: string;
}) {
  const workspace = workspaces.value.find(
    (item) => item.id === payload.workspaceId,
  );
  if (!workspace) return;
  workspaceProjectSync.markWorkspaceLoaded(
    workspace.id,
    workspace.projectPath || "",
  );
  const previousPath = workspace.projectPath;
  const previousPathSelected = workspace.projectPathSelected;
  const previousInitialized = workspace.projectInitialized;

  try {
    const existingProject = await loadWorkspaceProject(payload.path);
    if (existingProject.id !== workspace.id) {
      throw new Error(
        "The selected folder belongs to a different Carteiro workspace.",
      );
    }
    for (const environment of existingProject.environments) {
      const localEnvironment = workspace.environments.find(
        (item) => item.id === environment.id,
      );
      if (!environment.variables.length && localEnvironment) {
        environment.variables = localEnvironment.variables;
      }
    }
    existingProject.projectPath = payload.path;
    existingProject.projectPathSelected = true;
    existingProject.projectInitialized = true;
    reloadWorkspaceProject(existingProject);
  } catch {
    try {
      workspace.projectPath = payload.path;
      workspace.projectPathSelected = true;
      workspace.projectInitialized = false;
      await syncWorkspaceProject(workspace);
      workspace.projectInitialized = true;
    } catch (syncError) {
      workspace.projectPath = previousPath;
      workspace.projectPathSelected = previousPathSelected;
      workspace.projectInitialized = previousInitialized;
      alert(`Unable to connect this workspace folder: ${String(syncError)}`);
      return;
    }
  }
}

function reloadWorkspaceProject(loadedWorkspace: Workspace) {
  const workspace = workspaces.value.find(
    (item) => item.id === loadedWorkspace.id,
  );
  if (!workspace) return;

  for (const savedRequest of loadedWorkspace.requests) {
    const openedTab = tabs.value.find(
      (tab) => tab.savedRequestId === savedRequest.id,
    );
    if (!openedTab) continue;
    Object.assign(openedTab, {
      name: savedRequest.name,
      method: savedRequest.method,
      protocol: savedRequest.protocol || "http",
      protocolConfig: savedRequest.protocolConfig,
      url: savedRequest.url,
      reqBody: savedRequest.reqBody || "",
      queryParams: savedRequest.queryParams || [],
      headerParams: savedRequest.headerParams || [],
      auth: savedRequest.auth || { type: "none" },
      preRequestScript: savedRequest.preRequestScript || "",
      testScript: savedRequest.testScript || "",
      postRequestScript: savedRequest.postRequestScript || "",
    });
  }

  Object.assign(workspace, loadedWorkspace);
}

function openGitDiff(payload: {
  path: string;
  original: string;
  modified: string;
  workspaceId: string;
  historyCommit?: {
    parentHash: string | null;
    commitHash: string;
    shortCommitHash: string;
    subject: string;
    author: string;
    email: string;
    date: string;
  };
}) {
  const workspaceId = payload.workspaceId;
  const existingTab = tabs.value.find(
    (tab) =>
      tab.gitDiff?.path === payload.path &&
      tab.gitDiff?.historyCommit?.commitHash ===
        payload.historyCommit?.commitHash &&
      (!tab.gitDiff.workspaceId || tab.gitDiff.workspaceId === workspaceId),
  );
  if (existingTab?.gitDiff) {
    Object.assign(existingTab.gitDiff, payload, {
      workspaceId,
      sideBySide: existingTab.gitDiff.sideBySide ?? true,
    });
    activeTabId.value = existingTab.id;
    return;
  }
  addNewTab({
    name: `GIT Diff: ${payload.path}${payload.historyCommit ? ` (${payload.historyCommit.shortCommitHash})` : ""}`,
    method: "GET",
    protocol: "http",
    workspaceId,
    gitDiff: { ...payload, workspaceId, sideBySide: true },
  });
}

function openMarkdownFile(payload: {
  workspaceId: string;
  rootPath: string;
  fileName: string;
  path?: string;
  contents: string;
}) {
  const markdownEditor = { ...payload, path: payload.path || payload.fileName };
  const existingTab = tabs.value.find(
    (tab) =>
      tab.markdownEditor?.workspaceId === payload.workspaceId &&
      tab.markdownEditor.path === markdownEditor.path,
  );
  if (existingTab?.markdownEditor) {
    existingTab.markdownEditor.rootPath = payload.rootPath;
    activeTabId.value = existingTab.id;
    return;
  }
  addNewTab({
    name: payload.fileName,
    method: "GET",
    protocol: "http",
    workspaceId: payload.workspaceId,
    markdownEditor,
  });
}

function updateActiveWorkspaceGitStatus(
  payload: {
    workspaceId: string;
    isRepository: boolean;
    branch: string;
  } | null,
) {
  if (payload && payload.workspaceId === activeWorkspaceId.value) {
    activeWorkspaceGitStatus.value = payload;
  }
}

async function refreshActiveWorkspaceGitStatus() {
  if (!isDesktopRuntime()) {
    activeWorkspaceGitStatus.value = null;
    return;
  }
  const requestId = ++activeWorkspaceGitStatusRequestId;
  const workspace = workspaces.value.find(
    (item) => item.id === activeWorkspaceId.value,
  );
  const rootPath =
    workspace?.projectPathSelected && workspace.projectPath
      ? workspace.projectPath
      : "";
  if (!workspace || !rootPath) {
    activeWorkspaceGitStatus.value = null;
    return;
  }
  try {
    const status = await invoke<{
      isRepository: boolean;
      branch: string;
    }>("git_workspace_status", { rootPath });
    if (
      requestId === activeWorkspaceGitStatusRequestId &&
      workspace.id === activeWorkspaceId.value &&
      rootPath === workspace.projectPath
    ) {
      activeWorkspaceGitStatus.value = {
        workspaceId: workspace.id,
        isRepository: status.isRepository,
        branch: status.branch,
      };
    }
  } catch (error) {
    if (requestId === activeWorkspaceGitStatusRequestId) {
      activeWorkspaceGitStatus.value = null;
      console.error("Unable to refresh active workspace Git status.", error);
    }
  }
}

watch(
  () => {
    const workspace = workspaces.value.find(
      (item) => item.id === activeWorkspaceId.value,
    );
    return [
      activeWorkspaceId.value,
      workspace?.projectPath || "",
      Boolean(workspace?.projectPathSelected),
    ];
  },
  () => void refreshActiveWorkspaceGitStatus(),
  { immediate: true },
);

watch(
  locale,
  async () => {
    try {
      await invoke("set_native_menu_labels", { labels: nativeMenuLabels() });
    } catch {
      // Web preview fallback
    }
  },
  { immediate: true },
);

watch(
  () => [
    flows.value.map((flow) => ({ id: flow.id, name: flow.name })),
    history.value.slice(0, 20).map((item) => item.id),
  ],
  async () => {
    try {
      await invoke("update_flow_menus", {
        flows: flows.value.map((flow) => ({ id: flow.id, name: flow.name })),
      });
      await invoke("update_history_menu", {
        items: history.value.slice(0, 20).map((item) => ({
          id: item.id,
          name: `${item.method} ${item.title || item.url || "Untitled request"}`,
        })),
        total: history.value.length,
      });
    } catch {
      // Web preview fallback
    }
  },
  { immediate: true, deep: true },
);

watch(
  () => [
    globalEnvironments.value.map((env) => ({ id: env.id, name: env.name })),
    globalActiveEnvId.value,
  ],
  async () => {
    try {
      await invoke("update_environment_menus", {
        environments: globalEnvironments.value.map((env) => ({
          id: env.id,
          name: env.name,
        })),
        hasActive: Boolean(activeEnvironment.value),
      });
    } catch {
      // Web preview fallback
    }
  },
  { immediate: true, deep: true },
);

watch(
  activeTab,
  (newTab) => {
    if (!newTab) return;

    if (newTab.gitFileEditor) {
      if (newTab.gitFileEditor.workspaceId !== activeWorkspaceId.value) {
        activeWorkspaceId.value = newTab.gitFileEditor.workspaceId;
      }
      leftSidebarTab.value = "git-files";
      isLeftSidebarOpen.value = true;
      return;
    }

    if (newTab.flowId) {
      leftSidebarTab.value = "flows";
      return;
    }

    if (newTab.savedRequestId && newTab.workspaceId) {
      leftSidebarTab.value = "workspaces";
      if (newTab.workspaceId !== activeWorkspaceId.value) {
        activeWorkspaceId.value = newTab.workspaceId;
      }
    }

    const tabWorkspaceId =
      newTab.gitFileHistory?.workspaceId ||
      newTab.gitHistory?.workspaceId ||
      newTab.gitDiff?.workspaceId ||
      newTab.markdownEditor?.workspaceId;
    if (tabWorkspaceId && tabWorkspaceId !== activeWorkspaceId.value) {
      activeWorkspaceId.value = tabWorkspaceId;
    }
    if (newTab.markdownEditor) leftSidebarTab.value = "git-files";
  },
  { immediate: true },
);
</script>

<template>
  <div
    class="app-layout"
    :class="{ 'app-layout--loading': isAppLoadingVisible && !isAppReady }"
  >
    <AppHeader
      :tab-count="tabs.length"
      :can-save-to-collection="canSaveToCollection"
      :can-save-multiple-to-collection="canSaveMultipleToCollection"
      :theme-mode="themeMode"
      :workspaces="workspaces"
      :active-workspace-id="activeWorkspaceId"
      :environments="globalEnvironments"
      :active-env-id="globalActiveEnvId"
      @select-env="selectEnvironment"
      @create-env="openModal('create')"
      @add-variable="openModal('add-variable')"
      @import-env="importEnvironmentFromFile"
      @export-active-env="exportActiveEnvironment"
      @export-env="exportEnvironmentById"
      @delete-active-env="openDeleteActive"
      @delete-env="openDeleteById"
      @next-env="changeEnvironment(1)"
      @previous-env="changeEnvironment(-1)"
      :flows="flows"
      :history="history"
      @create-flow="createFlow"
      @import-flow="importFlow"
      @export-flow="exportFlowById"
      @delete-flow="promptDeleteFlow"
      @select-history="onSelectHistory"
      @delete-history="removeHistoryItem"
      @clear-history="clearHistory"
      @new-tab="openCreateRequestModal()"
      @paste-request="isPasteRequestModalOpen = true"
      @close-tab="closeTab(activeTabId)"
      @close-all-tabs="closeAllTabs"
      @open="openRequestFile(openRequestFromFile, true)"
      @save="handleSaveRequest()"
      @save-multiple="saveMultipleRequestsToFile(tabs)"
      @save-to-collection="handleSaveTabToCollection(activeTabId)"
      @save-multiple-to-collection="handleSaveMultipleTabsToCollection"
      :current-url="activeTab?.url || ''"
      :dev-tools-open="isTerminalOpen"
      @cookie-manager="isCookieManagerOpen = true"
      @documentation="openDocumentationTab()"
      @release-notes="openDocumentationTab('release-notes')"
      @settings="openSettingsTab"
      @about="openAbout"
      @set-theme="setTheme"
      @toggle-dev-tools="toggleDevToolsPanel"
      @create-workspace="isCreateWorkspaceModalOpen = true"
      @clone-workspace-from-git="openGitCloneModal"
      @select-workspace="activeWorkspaceId = $event"
      @import-workspace="triggerImportFromHeader"
      @export-workspace="triggerExportWorkspaceFromHeader"
      @next-workspace="changeWorkspace(1)"
      @previous-workspace="changeWorkspace(-1)"
      @export-workspace-by-id="triggerExportWorkspaceById"
      @delete-workspace-by-id="promptDeleteWorkspaceById"
      @delete-workspace="
        () => {
          const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);
          if (activeWs) promptDeleteWorkspace(activeWs);
        }
      "
    />

    <div class="main-body-container">
      <!-- No template do src/App.vue -->
      <LeftSidebar
        v-model:active-tab="leftSidebarTab"
        v-model:is-open="isLeftSidebarOpen"
        :history="history"
        :workspaces="workspaces"
        :active-workspace-id="activeWorkspaceId"
        :environments="environments"
        :active-env-id="activeEnvId"
        :tabs="tabs"
        :initial-flow-id="activeTab?.flowId"
        :initial-request-id="activeTab?.savedRequestId"
        :has-git-repository="hasActiveGitRepository"
        :git-log-level="gitLogLevel"
        :active-git-file-path="
          activeTab?.gitFileEditor?.workspaceId === activeWorkspaceId
            ? activeTab.gitFileEditor.path
            : undefined
        "
        @select-history="onSelectHistory"
        @delete-history="removeHistoryItem"
        @clear-history="clearHistory"
        @select-workspace="activeWorkspaceId = $event"
        @create-workspace="isCreateWorkspaceModalOpen = true"
        @delete-workspace="handleDeleteWorkspace"
        @create-folder="handleCreateFolder"
        @delete-folder="handleDeleteFolder"
        @create-request="handleCreateRequest"
        @open-request="onOpenSavedRequest"
        @delete-request="handleDeleteRequest"
        @select-env="selectEnvironment"
        @open-environment="openEnvironmentVariables"
        @open-flow="openFlow"
        @import-workspace="handleWorkspaceImport"
        @export-workspace="triggerExportWorkspaceFromHeader"
        @close-tab="closeTab"
        @update-workspace-path="updateWorkspaceProjectPath"
        @reload-workspace="reloadWorkspaceProject"
        @open-git-diff="openGitDiff"
        @open-git-history="openGitHistory"
        @open-markdown-file="openMarkdownFile"
        @open-git-file="openGitFile"
        @rename-git-file="renameGitFile"
        @repository-status="updateActiveWorkspaceGitStatus"
        @git-output="appendGitOutput"
        @git-status="showGitActionStatus"
      />

      <div class="content-container">
        <TabBar
          v-if="tabs.length > 0"
          :tabs="tabs"
          :active-tab-id="activeTabId"
          :get-tab-label="getTabLabel"
          :is-sidebar-open="isSidebarOpen"
          @select="activeTabId = $event"
          @close="closeTab"
          @close-other-tabs="closeTabsExcept"
          @close-tabs-left="closeTabsToLeft"
          @close-tabs-right="closeTabsToRight"
          @close-all-tabs="closeAllTabs"
          @move-tab="moveTab"
          @reorder-tabs="reorderTabs"
          @save-tab="
            (id) => {
              const tab = tabs.find((item) => item.id === id);
              if (tab) saveRequestToFile(tab);
            }
          "
          @save-to-collection="handleSaveTabToCollection"
          @duplicate-tab="duplicateTab"
          @add="openCreateRequestModal()"
          @toggle-sidebar="isSidebarOpen = !isSidebarOpen"
          @rename="({ id, name }) => renameTab(id, name)"
        />

        <EmptyStateView
          v-if="tabs.length === 0 || !activeTab"
          @new-request="openCreateRequestModal()"
          @open-request="openRequestFile(openRequestFromFile, true)"
        />

        <div v-else class="workspace-wrapper">
          <main class="main-content">
            <SettingsTab
              v-if="activeTab.isSettings"
              :theme-mode="themeMode"
              @set-theme="setTheme"
            />

            <DocumentationView
              v-else-if="activeTab.documentation"
              :key="`${activeTab.id}-documentation`"
              :initial-page-id="activeTab.documentation.pageId"
              @update:page-id="activeTab.documentation.pageId = $event"
              @open-documentation-file="openDocumentationFileCopy"
            />

            <GitDiffTab
              v-else-if="activeTab.gitDiff"
              :key="`${activeTab.id}-git-diff`"
              :tab="activeTab"
              @toggle-layout="
                activeTab.gitDiff.sideBySide = !activeTab.gitDiff.sideBySide
              "
            />

            <GitHistoryTab
              v-else-if="activeTab.gitHistory || activeTab.gitFileHistory"
              :key="`${activeTab.id}-git-history`"
              :tab="activeTab"
              :refresh-key="gitHistoryRefreshKey"
              @open-diff="openGitDiff"
              @open-file-history="openGitFileHistory"
            />

            <MarkdownEditorTab
              v-else-if="activeTab.markdownEditor"
              :key="`${activeTab.id}-markdown-editor`"
              :tab="activeTab"
            />

            <GitFileEditorTab
              v-else-if="activeTab.gitFileEditor"
              :key="`${activeTab.id}-git-file-editor`"
              :tab="activeTab"
              @saved="reloadWorkspaceAfterGitFileSave"
            />

            <EnvironmentVariablesTab
              v-else-if="activeTab.environmentId"
              :environments="globalEnvironments"
              :environment-id="activeTab.environmentId"
            />

            <FlowsPanel
              v-else-if="activeTab.flowId"
              class="flow-workspace"
              :workspaces="workspaces"
              :active-workspace-id="activeWorkspaceId"
              :initial-flow-id="activeTab.flowId"
            />

            <!-- Realtime & RPC Protocols -->
            <WebSocketPanel
              v-else-if="activeTab.protocol === 'websocket'"
              :key="`${activeTab.id}-websocket`"
              :tab="activeTab"
              :env-variables="activeEnvVariables"
            />

            <SocketIoPanel
              v-else-if="activeTab.protocol === 'socketio'"
              :key="`${activeTab.id}-socketio`"
              :tab="activeTab"
              :env-variables="activeEnvVariables"
            />

            <GraphQLPanel
              v-else-if="activeTab.protocol === 'graphql'"
              :key="`${activeTab.id}-graphql`"
              :tab="activeTab"
              :env-variables="activeEnvVariables"
            />

            <GrpcPanel
              v-else-if="activeTab.protocol === 'grpc'"
              :key="`${activeTab.id}-grpc`"
              :tab="activeTab"
              :env-variables="activeEnvVariables"
            />

            <MqttPanel
              v-else-if="activeTab.protocol === 'mqtt'"
              :key="`${activeTab.id}-mqtt`"
              :tab="activeTab"
              :env-variables="activeEnvVariables"
            />

            <EventStreamPanel
              v-else-if="activeTab.protocol === 'eventstream'"
              :key="`${activeTab.id}-eventstream`"
              :tab="activeTab"
              :env-variables="activeEnvVariables"
            />

            <template v-else>
              <RequestBar
                v-model:method="activeTab.method"
                v-model:url="activeTab.url"
                :loading="activeTab.loading"
                :variables="activeEnvVariables"
                @send="handleSend(activeTab)"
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
                  :key="activeTab.id"
                  v-model:body="activeTab.reqBody"
                  v-model:queryParams="activeTab.queryParams"
                  v-model:headerParams="activeTab.headerParams"
                  v-model:auth="activeTab.auth"
                  v-model:preRequestScript="activeTab.preRequestScript"
                  v-model:testScript="activeTab.testScript"
                  v-model:postRequestScript="activeTab.postRequestScript"
                  :method="activeTab.method"
                  :url="activeTab.url"
                  :response="activeTab.response"
                  :loading="activeTab.loading"
                  :env-variables="activeEnvVariables"
                  :test-result="activeTab.testResult"
                  :horizontal-layout="isPanelsHorizontal"
                  :show-layout-toggle="!isCompactViewport"
                  @cookie-manager="isCookieManagerOpen = true"
                  @run-post-request-script="runPostRequestScript(activeTab)"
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
                  :aria-orientation="
                    isPanelsHorizontal ? 'vertical' : 'horizontal'
                  "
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
                  :response="activeTab.response"
                  :error="activeTab.errorMsg"
                  :test-result="activeTab.testResult"
                  :post-request-result="activeTab.postRequestResult"
                />
              </div>
            </template>
          </main>

          <ExportSidebar
            v-if="
              !activeTab.environmentId &&
              !activeTab.isSettings &&
              !activeTab.documentation
            "
            :tab="activeTab"
            :flow="activeFlowCode?.flow"
            :flow-requests="activeFlowCode?.requests"
            :missing-flow-request-ids="activeFlowCode?.missingRequestIds"
            :is-open="isSidebarOpen"
            :env-variables="activeEnvVariables"
            @close="isSidebarOpen = false"
          />
        </div>
      </div>
    </div>

    <TerminalPanel
      v-if="isTerminalInitialized"
      :is-open="isTerminalOpen"
      :active-view="activeBottomPanel"
      :console-entries="postRequestConsoleEntries"
      :git-entries="gitOutputEntries"
      :git-log-level="gitLogLevel"
      :memory-usage="memoryUsage"
      :cpu-usage="cpuUsage"
      :storage-usage="storageUsage"
      :process-id="processId"
      :runtime-seconds="runtimeSeconds"
      :open-files-size="totalOpenFileSizeBytes"
      :format-bytes="formatBytes"
      @select-view="activeBottomPanel = $event"
      @clear-console="clearPostRequestConsole"
      @clear-git-output="clearGitOutput"
      @update-git-log-level="updateGitLogLevel"
      @toggle="isTerminalOpen = false"
    />

    <AppStatusBar
      :theme-mode="themeMode"
      @set-theme="setTheme"
      :request-status="requestStatus"
      :git-action-status="gitActionStatus"
      :workspaces="workspaces"
      :active-workspace-id="activeWorkspaceId"
      :active-environment-name="activeEnvironment?.name || t('status.default')"
      :environments="globalEnvironments"
      :active-env-id="globalActiveEnvId"
      @select-env="selectEnvironment"
      :tab-count="tabs.length"
      :dev-tools-open="isTerminalOpen"
      :git-connected="
        Boolean(
          activeWorkspaceGitStatus?.workspaceId === activeWorkspaceId &&
          activeWorkspaceGitStatus?.isRepository,
        )
      "
      :git-branch="
        activeWorkspaceGitStatus?.workspaceId === activeWorkspaceId
          ? activeWorkspaceGitStatus.branch
          : ''
      "
      @select-workspace="activeWorkspaceId = $event"
      @toggle-dev-tools="toggleDevToolsPanel"
    />

    <!-- Insira este bloco logo antes do último </div> do template principal -->
    <EnvironmentModals
      @delete-environment="deleteEnvironmentAndSyncWorkspaces"
    />

    <AboutModal :is-open="isAboutOpen" @close="isAboutOpen = false" />
    <CookieManagerModal
      :is-open="isCookieManagerOpen"
      :current-url="activeTab?.url || ''"
      @close="isCookieManagerOpen = false"
    />

    <FlowDeleteModal
      :flow-name="flowToDelete?.name ?? null"
      @close="cancelDeleteFlow"
      @confirm="confirmDeleteFlow"
    />

    <WorkspaceCreateModal
      :is-open="isCreateWorkspaceModalOpen"
      :workspaces="workspaces"
      @close="isCreateWorkspaceModalOpen = false"
      @confirm="executeCreateWorkspace"
    />

    <GitCloneModal
      :is-open="isGitCloneModalOpen"
      @close="isGitCloneModalOpen = false"
      @cloned="handleGitRepositoryCloned"
    />

    <WorkspaceImportRenameModal
      :is-open="pendingImportRenames !== null"
      :workspace-name="pendingImportRenames?.workspaceName ?? ''"
      :workspace-name-conflict="
        pendingImportRenames?.workspaceNameConflict ?? false
      "
      :existing-workspace-names="
        pendingImportRenames?.existingWorkspaceNames ?? []
      "
      :environment-names="pendingImportRenames?.environmentNames ?? []"
      :conflicting-environments="
        pendingImportRenames?.conflictingEnvironments ?? []
      "
      :existing-environment-names="
        pendingImportRenames?.existingEnvironmentNames ?? []
      "
      @close="finishImportRenames(null)"
      @confirm="finishImportRenames"
    />

    <DuplicateNamesModal
      v-if="pendingDuplicateNames && !pendingImportRenames"
      :duplicates="pendingDuplicateNames.duplicates"
      :all-entries="pendingDuplicateNames.allEntries"
      @close="pendingDuplicateNames = null"
      @confirm="applyDuplicateNameRenames"
    />

    <AutoSavePromptModal />
    <FileAlreadyOpenModal />

    <WorkspaceDeleteModal
      :is-open="workspaceToDelete !== null"
      :workspace="workspaceToDelete"
      @close="cancelDeleteWorkspace"
      @confirm="executeDeleteWorkspace"
    />

    <AlertModal
      :is-open="isAlertModalOpen"
      :title="alertTitle"
      :message="alertMessage"
      @close="isAlertModalOpen = false"
    />

    <FileSessionRecoveryModal
      :sessions="fileRecoveryIssues"
      @keep="
        (id) => {
          const session = fileRecoveryIssues.find((item) => item.id === id);
          if (session) keepRecoveredStructure(session);
        }
      "
      @discard="
        (id) => {
          const session = fileRecoveryIssues.find((item) => item.id === id);
          if (session) discardRecoveredStructure(session);
        }
      "
    />

    <PasteRequestModal
      :is-open="isPasteRequestModalOpen"
      @close="isPasteRequestModalOpen = false"
      @import="openPastedRequest"
    />

    <CreateRequestModal
      :is-open="isCreateRequestModalOpen"
      @close="isCreateRequestModalOpen = false"
      @confirm="handleConfirmCreateRequest"
    />

    <WindowResizeHandles />

    <AppLoadingScreen
      v-if="isAppLoadingVisible"
      :progress="loadingProgress"
      :status-text="loadingStatusText"
      :is-fading-out="isAppReady"
    />
  </div>
</template>

<style>
@import "./styles/app-shell.css";
</style>
