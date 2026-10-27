import { Channel, invoke } from "@tauri-apps/api/core";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { nextTick, onMounted, onUnmounted, reactive, ref, watch } from "vue";
import { useI18n } from "../../../i18n";
import { TERMINAL_OPTIONS } from "../../../utils/developer-tools/terminal/presets";
import { useSessionNavigation } from "./useSessionNavigation";
import type { TerminalOutput, TerminalSessionView } from "../../../types/developer-tools/terminal";

export function useTerminalSessions(props: {
  isOpen: boolean;
  isDesktop: boolean;
}) {
  const { t } = useI18n();
  const isDesktop = props.isDesktop;
  const sessions = ref<TerminalSessionView[]>([]);
  const activeSessionId = ref<string | null>(null);
  const errorMessage = ref("");
  const viewport = ref<HTMLElement | null>(null);
  const navigation = useSessionNavigation();
  const { sessionsList, updateSessionNavigation } = navigation;
  const terminalHosts = new Map<string, HTMLElement>();
  const terminals = new Map<string, Terminal>();
  const fitAddons = new Map<string, FitAddon>();
  const channels = new Map<string, Channel<TerminalOutput>>();
  let nextSessionNumber = 1;
  let resizeObserver: ResizeObserver | null = null;
  let themeObserver: MutationObserver | null = null;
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

    const terminal = new Terminal({ ...TERMINAL_OPTIONS, theme: terminalTheme() });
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
    const session = reactive<TerminalSessionView>({
      id: crypto.randomUUID(),
      number: nextSessionNumber++,
      starting: true,
      started: false,
      exited: false,
    });
    sessions.value.push(session);
    activeSessionId.value = session.id;

    await nextTick();
    try {
      mountTerminal(session.id);
    } catch (error) {
      sessions.value = sessions.value.filter((item) => item.id !== session.id);
      activeSessionId.value = sessions.value[sessions.value.length - 1]?.id ?? null;
      setError(error);
      return;
    }
    const terminal = terminals.get(session.id);
    if (!terminal) {
      sessions.value = sessions.value.filter((item) => item.id !== session.id);
      activeSessionId.value = sessions.value[sessions.value.length - 1]?.id ?? null;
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
      activeSessionId.value = sessions.value[sessions.value.length - 1]?.id ?? null;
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
  return {
    ...navigation,
    sessions,
    activeSessionId,
    errorMessage,
    viewport,
    registerTerminalHost,
    startSession,
    selectSession,
    closeSession,
  };
}
