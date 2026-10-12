<script setup lang="ts">
import { Channel, invoke, isTauri } from "@tauri-apps/api/core";
import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import { nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { useI18n } from "../../i18n";
import { PhPlus, PhTerminal, PhX } from "@phosphor-icons/vue";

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

const props = defineProps<{ isOpen: boolean }>();
const emit = defineEmits<{ (event: "toggle"): void }>();
const { t } = useI18n();
const isDesktop = isTauri();
const sessions = ref<TerminalSessionView[]>([]);
const activeSessionId = ref<string | null>(null);
const errorMessage = ref("");
const viewport = ref<HTMLElement | null>(null);
const terminalHosts = new Map<string, HTMLElement>();
const terminals = new Map<string, Terminal>();
const fitAddons = new Map<string, FitAddon>();
const channels = new Map<string, Channel<TerminalOutput>>();
let nextSessionNumber = 1;
let resizeObserver: ResizeObserver | null = null;
let themeObserver: MutationObserver | null = null;

const DEFAULT_TERMINAL_HEIGHT = 260;
const MIN_TERMINAL_HEIGHT = 120;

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

onMounted(() => {
  window.addEventListener("resize", handleWindowResize);
  if (viewport.value) {
    resizeObserver = new ResizeObserver(() => {
      if (activeSessionId.value) fitTerminal(activeSessionId.value);
    });
    resizeObserver.observe(viewport.value);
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
    :aria-label="t('view.terminal')"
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
      <div class="terminal-panel__title">
        <PhTerminal :size="16" aria-hidden="true" />
        <span>{{ t("view.terminal") }}</span>
      </div>

      <div
        v-if="sessions.length"
        class="terminal-panel__sessions"
        role="tablist"
      >
        <div
          v-for="session in sessions"
          :key="session.id"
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
        <button
          type="button"
          class="terminal-panel__action terminal-panel__hide"
          :aria-label="t('terminal.toggle')"
          :title="t('terminal.toggle')"
          @click="emit('toggle')"
        >
          <PhX :size="16" aria-hidden="true" />
        </button>
      </div>
    </header>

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
  </section>
</template>

<style>
@import "@xterm/xterm/css/xterm.css";
@import "../../styles/components/terminal-panel.css";
</style>
