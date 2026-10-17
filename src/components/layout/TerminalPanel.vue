<!-- Terminal Panel Component 
  src/components/layout/TerminalPanel.vue
-->
<script setup lang="ts">
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useI18n } from "../../i18n";
import {
  PhCpu,
  PhCaretLeft,
  PhCaretRight,
  PhDatabase,
  PhFiles,
  PhGauge,
  PhMemory,
  PhMagnifyingGlass,
  PhPlus,
  PhTerminal,
  PhTrash,
  PhX,
  PhGitBranch,
  PhArrowDown,
} from "@phosphor-icons/vue";

type TerminalOutput = {
  data: number[];
  exited: boolean;
};

type TerminalSessionView = {
  id: string;
  number: number;
  starting: boolean;
  started: boolean;
  exited: boolean;
};

type ConsoleEntry = {
  id: string;
  timestamp: number;
  requestName: string;
  message: string;
};
type GitLogLevel = "trace" | "debug" | "info" | "warn" | "error" | "off";
type GitOutputEntry = {
  id: string;
  timestamp: number;
  level: Exclude<GitLogLevel, "off">;
  command: string;
  message: string;
};

const props = defineProps<{
  isOpen: boolean;
  activeView: "terminal" | "performance" | "console" | "git-output";
  consoleEntries: ConsoleEntry[];
  gitEntries: GitOutputEntry[];
  gitLogLevel: GitLogLevel;
  memoryUsage: number | null;
  cpuUsage: number | null;
  storageUsage: number | null;
  processId: number | null;
  runtimeSeconds: number;
  openFilesSize: number | null;
  formatBytes: (bytes: number) => string;
}>();
const emit = defineEmits<{
  (event: "toggle"): void;
  (
    event: "select-view",
    view: "terminal" | "performance" | "console" | "git-output",
  ): void;
  (event: "clear-console"): void;
  (event: "clear-git-output"): void;
  (event: "update-git-log-level", level: GitLogLevel): void;
}>();
const { t } = useI18n();
const isDesktop = isTauri();
const displayActiveView = computed(() =>
  !isDesktop && props.activeView === "terminal" ? "console" : props.activeView,
);
watch(
  () => props.activeView,
  (view) => {
    if (!isDesktop && view === "terminal") emit("select-view", "console");
  },
  { immediate: true },
);
const sessions = ref<TerminalSessionView[]>([]);
const activeSessionId = ref<string | null>(null);
const errorMessage = ref("");
const consoleFilter = ref("");
const gitFilter = ref("");
const isGitAutoScrollEnabled = ref(true);
const isConsoleFilterOpen = ref(false);
const viewport = ref<HTMLElement | null>(null);
const gitOutputViewport = ref<HTMLElement | null>(null);
const sessionsList = ref<HTMLElement | null>(null);
const hasSessionOverflow = ref(false);
const canScrollSessionsLeft = ref(false);
const canScrollSessionsRight = ref(false);
const terminalHosts = new Map<string, HTMLElement>();
const terminals = new Map<string, Terminal>();
const fitAddons = new Map<string, FitAddon>();
const channels = new Map<string, Channel<TerminalOutput>>();
let nextSessionNumber = 1;
let resizeObserver: ResizeObserver | null = null;
let themeObserver: MutationObserver | null = null;

const filteredConsoleEntries = computed(() => {
  const query = consoleFilter.value.trim().toLocaleLowerCase();
  if (!query) return props.consoleEntries;
  return props.consoleEntries.filter((entry) =>
    `${entry.requestName} ${entry.message}`.toLocaleLowerCase().includes(query),
  );
});
const filteredGitEntries = computed(() => {
  const terms = gitFilter.value
    .trim()
    .toLocaleLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (props.gitLogLevel === "off") return [];
  const levels: Exclude<GitLogLevel, "off">[] = [
    "trace",
    "debug",
    "info",
    "warn",
    "error",
  ];
  const minimumLevel = levels.indexOf(props.gitLogLevel);
  return props.gitEntries.filter((entry) => {
    if (levels.indexOf(entry.level) < minimumLevel) return false;
    const searchable =
      `${entry.level} ${entry.command} ${entry.message}`.toLocaleLowerCase();
    return terms.every((term) => searchable.includes(term));
  });
});

watch(
  () => [
    filteredGitEntries.value.length,
    filteredGitEntries.value[filteredGitEntries.value.length - 1]?.id,
    props.activeView,
    isGitAutoScrollEnabled.value,
  ],
  async () => {
    if (!isGitAutoScrollEnabled.value || props.activeView !== "git-output")
      return;
    await nextTick();
    const output = gitOutputViewport.value;
    if (output) output.scrollTop = output.scrollHeight;
  },
);

const DEFAULT_TERMINAL_HEIGHT = 260;
const MIN_TERMINAL_HEIGHT = 120;

function formatRuntime(totalSeconds: number): string {
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [
    days > 0 ? `${days}d` : "",
    hours > 0 || days > 0 ? `${hours}h` : "",
    minutes > 0 || hours > 0 || days > 0 ? `${minutes}m` : "",
    `${seconds}s`,
  ]
    .filter(Boolean)
    .join(" ");
}

function getStoredTerminalHeight(): number {
  if (typeof window === "undefined") return DEFAULT_TERMINAL_HEIGHT;
  try {
    const stored = localStorage.getItem("carteiro:terminal-height");
    const parsed = stored ? parseInt(stored, 10) : NaN;
    return Number.isFinite(parsed) && parsed >= MIN_TERMINAL_HEIGHT
      ? parsed
      : DEFAULT_TERMINAL_HEIGHT;
  } catch {
    return DEFAULT_TERMINAL_HEIGHT;
  }
}

const terminalHeight = ref(getStoredTerminalHeight());
const isResizing = ref(false);
let startY = 0;
let startHeight = 0;

function getMaxTerminalHeight(): number {
  if (typeof window === "undefined") return 600;
  return Math.max(MIN_TERMINAL_HEIGHT + 60, window.innerHeight - 150);
}

function clampTerminalHeight(height: number): number {
  return Math.min(
    getMaxTerminalHeight(),
    Math.max(MIN_TERMINAL_HEIGHT, height),
  );
}

function onPointerMove(event: PointerEvent) {
  if (!isResizing.value) return;
  const deltaY = startY - event.clientY;
  terminalHeight.value = clampTerminalHeight(startHeight + deltaY);
}

function stopResizing() {
  if (!isResizing.value) return;
  isResizing.value = false;
  window.removeEventListener("pointermove", onPointerMove);
  window.removeEventListener("pointerup", stopResizing);
  window.removeEventListener("pointercancel", stopResizing);
  try {
    localStorage.setItem(
      "carteiro:terminal-height",
      String(terminalHeight.value),
    );
  } catch {
    // Ignore localStorage errors
  }
  document.body.style.removeProperty("cursor");
  document.body.style.removeProperty("user-select");
}

function startResizing(event: PointerEvent) {
  if (event.button !== 0) return;
  event.preventDefault();
  isResizing.value = true;
  startY = event.clientY;
  startHeight = terminalHeight.value;
  document.body.style.cursor = "row-resize";
  document.body.style.userSelect = "none";
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", stopResizing);
  window.addEventListener("pointercancel", stopResizing);
}

function handleResizeKeydown(event: KeyboardEvent) {
  if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
  event.preventDefault();
  const delta = event.key === "ArrowUp" ? 20 : -20;
  terminalHeight.value = clampTerminalHeight(terminalHeight.value + delta);
  try {
    localStorage.setItem(
      "carteiro:terminal-height",
      String(terminalHeight.value),
    );
  } catch {
    // Ignore localStorage errors
  }
}

function resetHeight() {
  terminalHeight.value = DEFAULT_TERMINAL_HEIGHT;
  try {
    localStorage.setItem(
      "carteiro:terminal-height",
      String(DEFAULT_TERMINAL_HEIGHT),
    );
  } catch {
    // Ignore localStorage errors
  }
}

function handleWindowResize() {
  if (terminalHeight.value > getMaxTerminalHeight()) {
    terminalHeight.value = clampTerminalHeight(terminalHeight.value);
  }
}

function currentSession(id: string) {
  return sessions.value.find((session) => session.id === id);
}

function updateSessionNavigation() {
  const list = sessionsList.value;
  if (!list) {
    hasSessionOverflow.value = false;
    canScrollSessionsLeft.value = false;
    canScrollSessionsRight.value = false;
    return;
  }

  hasSessionOverflow.value = list.scrollWidth > list.clientWidth + 1;
  canScrollSessionsLeft.value = list.scrollLeft > 1;
  canScrollSessionsRight.value =
    list.scrollLeft + list.clientWidth < list.scrollWidth - 1;
}

function scrollSessions(direction: -1 | 1) {
  const list = sessionsList.value;
  if (!list) return;
  list.scrollBy({
    left: direction * Math.max(120, Math.floor(list.clientWidth * 0.7)),
    behavior: "smooth",
  });
}

function describeError(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function setError(error: unknown) {
  errorMessage.value = t("terminal.error", {
    message: describeError(error),
  });
}

function terminalTheme() {
  const styles = getComputedStyle(document.documentElement);
  return {
    background: styles.getPropertyValue("--bg-dark").trim() || "#1e1e1e",
    foreground: styles.getPropertyValue("--text-main").trim() || "#ffffff",
    cursor: styles.getPropertyValue("--accent-color").trim() || "#0e639c",
    selectionBackground:
      styles.getPropertyValue("--accent-color").trim() || "#0e639c",
  };
}

function refreshTerminalThemes() {
  const theme = terminalTheme();
  terminals.forEach((terminal) => {
    terminal.options.theme = theme;
  });
}

function registerTerminalHost(id: string, element: unknown) {
  if (element instanceof HTMLElement) terminalHosts.set(id, element);
  else terminalHosts.delete(id);
}

function fitTerminal(id: string) {
  if (!props.isOpen || id !== activeSessionId.value) return;
  const host = terminalHosts.get(id);
  const terminal = terminals.get(id);
  if (!host || !terminal || host.clientWidth === 0 || host.clientHeight === 0) {
    return;
  }

  const fitAddon = fitAddons.get(id);
  if (!fitAddon) return;
  fitAddon.fit();
}

function mountTerminal(id: string) {
  const host = terminalHosts.get(id);
  if (!host || terminals.has(id)) return;

  const terminal = new Terminal({
    convertEol: true,
    cursorBlink: true,
    fontFamily:
      'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
    fontSize: 12,
    scrollback: 5000,
    theme: terminalTheme(),
  });
  const fitAddon = new FitAddon();
  terminal.loadAddon(fitAddon);
  terminal.open(host);
  terminals.set(id, terminal);
  fitAddons.set(id, fitAddon);

  terminal.onData((data) => {
    const session = currentSession(id);
    if (!session?.started || session.exited) return;
    void invoke("write_terminal_input", { sessionId: id, data }).catch(
      setError,
    );
  });
  terminal.onResize(({ cols, rows }) => {
    const session = currentSession(id);
    if (!session?.started || session.exited) return;
    void invoke("resize_terminal_session", {
      sessionId: id,
      cols,
      rows,
    }).catch(setError);
  });
}

async function startSession() {
  if (!isDesktop) return;
  errorMessage.value = "";
  const session: TerminalSessionView = {
    id: crypto.randomUUID(),
    number: nextSessionNumber++,
    starting: true,
    started: false,
    exited: false,
  };
  sessions.value.push(session);
  activeSessionId.value = session.id;

  await nextTick();
  try {
    mountTerminal(session.id);
  } catch (error) {
    sessions.value = sessions.value.filter((item) => item.id !== session.id);
    activeSessionId.value = sessions.value.at(-1)?.id ?? null;
    setError(error);
    return;
  }
  const terminal = terminals.get(session.id);
  if (!terminal) {
    sessions.value = sessions.value.filter((item) => item.id !== session.id);
    activeSessionId.value = sessions.value.at(-1)?.id ?? null;
    setError(new Error("Unable to initialize the terminal view."));
    return;
  }

  const channel = new Channel<TerminalOutput>();
  channel.onmessage = (output) => {
    const sessionView = currentSession(session.id);
    const terminalView = terminals.get(session.id);
    if (!sessionView || !terminalView) return;
    if (output.data.length) terminalView.write(Uint8Array.from(output.data));
    if (output.exited && !sessionView.exited) {
      sessionView.exited = true;
      sessionView.starting = false;
      sessionView.started = false;
      terminalView.writeln(`\r\n${t("terminal.exited")}`);
    }
  };
  channels.set(session.id, channel);

  try {
    await invoke("start_terminal_session", {
      sessionId: session.id,
      cols: terminal.cols,
      rows: terminal.rows,
      onOutput: channel,
    });
    session.starting = false;
    session.started = true;
    fitTerminal(session.id);
    terminal.focus();
  } catch (error) {
    session.starting = false;
    session.exited = true;
    channels.delete(session.id);
    setError(error);
  }
}

function selectSession(id: string) {
  activeSessionId.value = id;
  errorMessage.value = "";
  void nextTick(() => {
    sessionsList.value
      ?.querySelector<HTMLElement>(`[data-session-id="${CSS.escape(id)}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    updateSessionNavigation();
    fitTerminal(id);
    terminals.get(id)?.focus();
  });
}

async function closeSession(id: string) {
  const session = currentSession(id);
  if (!session || session.starting) return;
  errorMessage.value = "";

  if (channels.has(id)) {
    try {
      await invoke("close_terminal_session", { sessionId: id });
    } catch (error) {
      setError(error);
      return;
    }
  }

  terminals.get(id)?.dispose();
  terminals.delete(id);
  fitAddons.delete(id);
  channels.delete(id);
  terminalHosts.delete(id);
  sessions.value = sessions.value.filter((item) => item.id !== id);
  if (activeSessionId.value === id) {
    activeSessionId.value = sessions.value.at(-1)?.id ?? null;
    const activeId = activeSessionId.value;
    if (activeId) void nextTick(() => fitTerminal(activeId));
  }
}

watch(
  () => props.isOpen,
  (isOpen) => {
    if (!isOpen || !activeSessionId.value) return;
    void nextTick(() => {
      const id = activeSessionId.value;
      if (!id) return;
      fitTerminal(id);
      terminals.get(id)?.focus();
    });
  },
);

watch(
  [sessions, activeSessionId, () => props.isOpen],
  async () => {
    await nextTick();
    if (sessionsList.value) {
      resizeObserver?.observe(sessionsList.value);
      if (activeSessionId.value) {
        sessionsList.value
          .querySelector<HTMLElement>(
            `[data-session-id="${CSS.escape(activeSessionId.value)}"]`,
          )
          ?.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    }
    updateSessionNavigation();
  },
  { deep: true },
);

onMounted(() => {
  window.addEventListener("resize", handleWindowResize);
  if (viewport.value) {
    resizeObserver = new ResizeObserver(() => {
      if (activeSessionId.value) fitTerminal(activeSessionId.value);
      updateSessionNavigation();
    });
    resizeObserver.observe(viewport.value);
    if (sessionsList.value) resizeObserver.observe(sessionsList.value);
  }
  themeObserver = new MutationObserver(refreshTerminalThemes);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-theme-name"],
  });
});

onUnmounted(() => {
  stopResizing();
  window.removeEventListener("resize", handleWindowResize);
  resizeObserver?.disconnect();
  themeObserver?.disconnect();
  for (const session of sessions.value) {
    if (session.started) {
      void invoke("close_terminal_session", {
        sessionId: session.id,
      }).catch((error) =>
        console.error("Unable to close terminal session.", error),
      );
    }
  }
  terminals.forEach((terminal) => terminal.dispose());
  terminals.clear();
});
</script>

<template>
  <section
    v-show="isOpen"
    class="terminal-panel"
    :class="{ 'terminal-panel--open': isOpen, 'is-resizing': isResizing }"
    :style="{ '--terminal-height': `${terminalHeight}px` }"
    :aria-hidden="!isOpen"
    :aria-label="t('devTools.title')"
  >
    <div
      class="terminal-resize-handle"
      :class="{ 'is-resizing': isResizing }"
      role="separator"
      aria-orientation="horizontal"
      :aria-label="t('terminal.resize')"
      :aria-valuenow="terminalHeight"
      :aria-valuemin="MIN_TERMINAL_HEIGHT"
      :aria-valuemax="getMaxTerminalHeight()"
      tabindex="0"
      @pointerdown="startResizing"
      @keydown="handleResizeKeydown"
      @dblclick="resetHeight"
    ></div>
    <header class="terminal-panel__toolbar">
      <div class="terminal-panel__views" role="tablist">
        <button
          v-if="isDesktop"
          type="button"
          role="tab"
          class="terminal-panel__view-tab"
          :class="{ 'is-active': displayActiveView === 'terminal' }"
          :aria-selected="displayActiveView === 'terminal'"
          @click="emit('select-view', 'terminal')"
        >
          <PhTerminal :size="15" aria-hidden="true" />
          {{ t("view.terminal") }}
        </button>
        <button
          type="button"
          role="tab"
          class="terminal-panel__view-tab"
          :class="{ 'is-active': displayActiveView === 'performance' }"
          :aria-selected="displayActiveView === 'performance'"
          @click="emit('select-view', 'performance')"
        >
          <PhGauge :size="15" aria-hidden="true" />
          {{ t("view.performance") }}
        </button>
        <button
          type="button"
          role="tab"
          class="terminal-panel__view-tab"
          :class="{ 'is-active': displayActiveView === 'console' }"
          :aria-selected="displayActiveView === 'console'"
          @click="emit('select-view', 'console')"
        >
          <PhTerminal :size="15" aria-hidden="true" />
          {{ t("devTools.console") }}
          <span
            v-if="consoleEntries.length"
            class="terminal-panel__console-count"
          >
            {{ consoleEntries.length }}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          class="terminal-panel__view-tab"
          :class="{ 'is-active': displayActiveView === 'git-output' }"
          :aria-selected="displayActiveView === 'git-output'"
          @click="emit('select-view', 'git-output')"
        >
          <PhGitBranch :size="15" aria-hidden="true" />
          {{ t("devTools.gitOutput") }}
          <span v-if="gitEntries.length" class="terminal-panel__console-count">
            {{ gitEntries.length }}
          </span>
        </button>
      </div>
      <button
        type="button"
        class="terminal-panel__action terminal-panel__hide"
        :aria-label="t('terminal.toggle')"
        :title="t('terminal.toggle')"
        @click="emit('toggle')"
      >
        <PhX :size="16" aria-hidden="true" />
      </button>
    </header>

    <div
      class="terminal-panel__terminal-view"
      v-show="displayActiveView === 'terminal'"
    >
      <div class="terminal-panel__sessions-toolbar">
        <div v-if="sessions.length" class="terminal-panel__sessions-nav">
          <button
            v-if="hasSessionOverflow"
            type="button"
            class="terminal-panel__session-nav-button"
            :aria-label="t('terminal.previousSession')"
            :title="t('terminal.previousSession')"
            :disabled="!canScrollSessionsLeft"
            @click="scrollSessions(-1)"
          >
            <PhCaretLeft :size="15" aria-hidden="true" />
          </button>
          <div
            ref="sessionsList"
            class="terminal-panel__sessions"
            role="tablist"
            @scroll="updateSessionNavigation"
          >
            <div
              v-for="session in sessions"
              :key="session.id"
              :data-session-id="session.id"
              class="terminal-panel__session"
              :class="{ 'is-active': activeSessionId === session.id }"
            >
              <button
                type="button"
                role="tab"
                class="terminal-panel__session-tab"
                :aria-selected="activeSessionId === session.id"
                @click="selectSession(session.id)"
              >
                <PhTerminal :size="14" aria-hidden="true" />
                {{ t("terminal.session", { number: session.number }) }}
                <span
                  v-if="session.starting"
                  class="terminal-panel__session-state"
                  >…</span
                >
                <span
                  v-else-if="session.exited"
                  class="terminal-panel__session-state"
                  >●</span
                >
              </button>
              <button
                type="button"
                class="terminal-panel__session-close"
                :aria-label="t('terminal.closeSession')"
                :title="t('terminal.closeSession')"
                :disabled="session.starting"
                @click="closeSession(session.id)"
              >
                <PhX :size="13" aria-hidden="true" />
              </button>
            </div>
          </div>
          <button
            v-if="hasSessionOverflow"
            type="button"
            class="terminal-panel__session-nav-button"
            :aria-label="t('terminal.nextSession')"
            :title="t('terminal.nextSession')"
            :disabled="!canScrollSessionsRight"
            @click="scrollSessions(1)"
          >
            <PhCaretRight :size="15" aria-hidden="true" />
          </button>
        </div>

        <div class="terminal-panel__actions">
          <button
            type="button"
            class="terminal-panel__action"
            :aria-label="t('terminal.newSession')"
            :title="t('terminal.newSession')"
            :disabled="!isDesktop"
            @click="startSession"
          >
            <PhPlus :size="16" aria-hidden="true" />
          </button>
        </div>
      </div>

      <p v-if="errorMessage" class="terminal-panel__error" role="alert">
        {{ errorMessage }}
      </p>
      <div
        ref="viewport"
        class="terminal-panel__viewport"
        :class="{ 'is-empty': sessions.length === 0 }"
      >
        <p v-if="!isDesktop" class="terminal-panel__unavailable">
          {{ t("terminal.unavailable") }}
        </p>
        <template v-else-if="sessions.length">
          <div
            v-for="session in sessions"
            :key="session.id"
            :ref="(element) => registerTerminalHost(session.id, element)"
            class="terminal-panel__screen"
            v-show="activeSessionId === session.id"
          ></div>
        </template>
        <div v-else-if="isDesktop" class="terminal-panel__empty">
          <PhTerminal :size="20" aria-hidden="true" />
          <span>{{ t("terminal.newSession") }}</span>
        </div>
      </div>
    </div>
    <div
      v-if="activeView === 'performance'"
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
    <section
      v-if="activeView === 'console'"
      class="terminal-panel__console"
      :aria-label="t('devTools.console')"
    >
      <div class="terminal-panel__console-toolbar">
        <label
          v-if="isConsoleFilterOpen"
          class="terminal-panel__console-filter"
        >
          <input
            v-model="consoleFilter"
            type="search"
            :aria-label="t('devTools.filterConsole')"
            :placeholder="t('devTools.filterPlaceholder')"
            autofocus
          />
        </label>
        <div class="terminal-panel__console-actions">
          <button
            type="button"
            class="terminal-panel__action"
            :class="{ 'is-active': isConsoleFilterOpen }"
            :title="t('devTools.filterConsole')"
            :aria-label="t('devTools.filterConsole')"
            :aria-pressed="isConsoleFilterOpen"
            @click="
              isConsoleFilterOpen = !isConsoleFilterOpen;
              if (!isConsoleFilterOpen) consoleFilter = '';
            "
          >
            <PhMagnifyingGlass :size="15" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="terminal-panel__action"
            :title="t('devTools.clearConsole')"
            :aria-label="t('devTools.clearConsole')"
            :disabled="!consoleEntries.length"
            @click="emit('clear-console')"
          >
            <PhTrash :size="15" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div class="terminal-panel__console-output" aria-live="polite">
        <p
          v-if="filteredConsoleEntries.length === 0"
          class="terminal-panel__console-empty"
        >
          {{
            consoleEntries.length
              ? t("devTools.noMatchingLogs")
              : t("devTools.noLogs")
          }}
        </p>
        <article
          v-for="entry in filteredConsoleEntries"
          :key="entry.id"
          class="terminal-panel__console-entry"
        >
          <time :datetime="new Date(entry.timestamp).toISOString()">
            {{ new Date(entry.timestamp).toLocaleTimeString() }}
          </time>
          <strong>{{ entry.requestName }}</strong>
          <pre>{{ entry.message }}</pre>
        </article>
      </div>
    </section>
    <section
      v-if="activeView === 'git-output'"
      class="terminal-panel__console terminal-panel__git-output"
      :aria-label="t('devTools.gitOutput')"
    >
      <div class="terminal-panel__console-toolbar">
        <label class="terminal-panel__console-filter">
          <input
            v-model="gitFilter"
            type="search"
            :aria-label="t('devTools.filterGitOutput')"
            :placeholder="t('devTools.filterPlaceholder')"
          />
        </label>
        <label class="terminal-panel__git-level">
          <span>{{ t("devTools.gitLogLevel") }}</span>
          <select
            :value="gitLogLevel"
            :aria-label="t('devTools.gitLogLevel')"
            @change="
              emit(
                'update-git-log-level',
                ($event.target as HTMLSelectElement).value as GitLogLevel,
              )
            "
          >
            <option value="trace">{{ t("devTools.logLevel.trace") }}</option>
            <option value="debug">{{ t("devTools.logLevel.debug") }}</option>
            <option value="info">{{ t("devTools.logLevel.info") }}</option>
            <option value="warn">{{ t("devTools.logLevel.warn") }}</option>
            <option value="error">{{ t("devTools.logLevel.error") }}</option>
            <option value="off">{{ t("devTools.logLevel.off") }}</option>
          </select>
        </label>
        <div class="terminal-panel__console-actions">
          <button
            type="button"
            class="terminal-panel__action"
            :class="{ 'is-active': isGitAutoScrollEnabled }"
            :title="
              isGitAutoScrollEnabled
                ? t('devTools.disableAutoScroll')
                : t('devTools.enableAutoScroll')
            "
            :aria-label="
              isGitAutoScrollEnabled
                ? t('devTools.disableAutoScroll')
                : t('devTools.enableAutoScroll')
            "
            :aria-pressed="isGitAutoScrollEnabled"
            @click="isGitAutoScrollEnabled = !isGitAutoScrollEnabled"
          >
            <PhArrowDown :size="15" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="terminal-panel__action"
            :title="t('devTools.clearGitOutput')"
            :aria-label="t('devTools.clearGitOutput')"
            :disabled="!gitEntries.length"
            @click="emit('clear-git-output')"
          >
            <PhTrash :size="15" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div
        ref="gitOutputViewport"
        class="terminal-panel__console-output"
        aria-live="polite"
      >
        <p
          v-if="!filteredGitEntries.length"
          class="terminal-panel__console-empty"
        >
          {{
            gitLogLevel === "off"
              ? t("devTools.gitOutputOff")
              : gitEntries.length
                ? t("devTools.noMatchingLogs")
                : t("devTools.noGitLogs")
          }}
        </p>
        <article
          v-for="entry in filteredGitEntries"
          :key="entry.id"
          class="terminal-panel__console-entry terminal-panel__git-entry"
        >
          <time :datetime="new Date(entry.timestamp).toISOString()">
            {{ new Date(entry.timestamp).toLocaleTimeString() }}
          </time>
          <strong :class="`terminal-panel__git-level--${entry.level}`"
            >{{ entry.level.toUpperCase() }} · {{ entry.command }}</strong
          >
          <pre>{{ entry.message }}</pre>
        </article>
      </div>
    </section>
  </section>
</template>

<style>
@import "@xterm/xterm/css/xterm.css";
@import "../../styles/components/terminal-panel.css";
</style>
