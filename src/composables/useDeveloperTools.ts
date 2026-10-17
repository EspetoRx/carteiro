import { computed, onUnmounted, ref, watch } from "vue";
import { useI18n } from "../i18n";
import { isDesktopRuntime } from "../utils/httpTransport";
import { useAppState } from "./useAppState";

type GitLogLevel = "trace" | "debug" | "info" | "warn" | "error" | "off";
type GitOutputEntry = {
  id: string;
  timestamp: number;
  level: Exclude<GitLogLevel, "off">;
  command: string;
  message: string;
};

export function useDeveloperTools(options: {
  tabs: ReturnType<typeof useAppState>["tabs"];
  activeRun: ReturnType<typeof useAppState>["activeRun"];
  workspaces: ReturnType<typeof useAppState>["workspaces"];
  activeTab: ReturnType<typeof useAppState>["activeTab"];
  refreshGitHistory: () => void;
}) {
  const { t } = useI18n();
  const isTerminalOpen = ref(false);
  const isTerminalInitialized = ref(false);
  const activeBottomPanel = ref<
    "terminal" | "performance" | "console" | "git-output"
  >(isDesktopRuntime() ? "terminal" : "console");
  const gitOutputEntries = ref<GitOutputEntry[]>([]);
  const gitLogLevel = ref<GitLogLevel>(getStoredGitLogLevel());
  const gitActionStatus = ref<{
    message: string;
    state: "success" | "error";
  } | null>(null);
  const postRequestConsoleEntries = ref<
    Array<{ id: string; timestamp: number; requestName: string; message: string }>
  >([]);
  const lastLoggedPostRequestResults = new Map<string, object>();
  const loggedFlowResults = new WeakSet<object>();
  const observedFlowRunIds = new Set<string>();
  let gitStatusTimeout: number | undefined;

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
    options.refreshGitHistory();
    if (gitStatusTimeout !== undefined) window.clearTimeout(gitStatusTimeout);
    gitStatusTimeout = window.setTimeout(() => {
      gitActionStatus.value = null;
      gitStatusTimeout = undefined;
    }, 5000);
  }

  watch(
    options.tabs,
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
    options.activeRun,
    (run) => {
      if (!run) return;

      if (run.runId && (run.status === "running" || run.status === "paused")) {
        observedFlowRunIds.add(run.runId);
      }
      if (!run.runId || !observedFlowRunIds.has(run.runId)) return;

      for (const result of run.results) {
        if (loggedFlowResults.has(result)) continue;
        loggedFlowResults.add(result);

        const workspace = options.workspaces.value.find((item) =>
          item.flows?.some((flow) => flow.id === run.flowId),
        );
        const flow = workspace?.flows?.find((item) => item.id === run.flowId);
        const request = workspace?.requests.find(
          (item) => item.id === result.requestId,
        );
        for (const message of result.postRequestResult?.logs || []) {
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
    if (options.activeRun.value) {
      if (options.activeRun.value.status === "running") {
        return { label: t("status.flowRunning"), state: "loading" };
      }
      if (options.activeRun.value.status === "paused") {
        return { label: t("status.flowPaused"), state: "loading" };
      }
      if (options.activeRun.value.status === "completed") {
        return { label: t("status.runCompleted"), state: "success" };
      }
      if (options.activeRun.value.status === "stopped") {
        return { label: t("status.runStopped"), state: "error" };
      }
    }

    if (
      options.activeTab.value?.loading ||
      options.activeTab.value?.progressState === "loading"
    ) {
      return { label: t("status.sending"), state: "loading" };
    }
    if (
      options.activeTab.value?.progressState === "error" ||
      options.activeTab.value?.errorMsg
    ) {
      return { label: t("status.failed"), state: "error" };
    }
    if (
      options.activeTab.value?.progressState === "success" ||
      options.activeTab.value?.response
    ) {
      return { label: t("status.completed"), state: "success" };
    }
    return { label: t("status.ready"), state: "ready" };
  });

  onUnmounted(() => {
    if (gitStatusTimeout !== undefined) window.clearTimeout(gitStatusTimeout);
  });

  return {
    activeBottomPanel,
    gitOutputEntries,
    gitLogLevel,
    gitActionStatus,
    postRequestConsoleEntries,
    isTerminalOpen,
    isTerminalInitialized,
    requestStatus,
    toggleDevToolsPanel,
    clearPostRequestConsole,
    appendGitOutput,
    clearGitOutput,
    updateGitLogLevel,
    showGitActionStatus,
  };
}
