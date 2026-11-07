import { ref, onMounted, onUnmounted } from "vue";
import { resizeKeyboardValue } from "../../../utils/app/resizeKeyboard";
import {
  DEFAULT_TERMINAL_HEIGHT,
  MIN_TERMINAL_HEIGHT,
  TERMINAL_HEIGHT_STORAGE_KEY,
  TERMINAL_RESIZE_STEP,
} from "../../../utils/developer-tools/terminal/presets";

export function useTerminalResize() {
  function getStoredTerminalHeight(): number {
    if (typeof window === "undefined") return DEFAULT_TERMINAL_HEIGHT;
    try {
      const stored = localStorage.getItem(TERMINAL_HEIGHT_STORAGE_KEY);
      const parsed = stored ? parseInt(stored, 10) : NaN;
      return Number.isFinite(parsed) && parsed >= MIN_TERMINAL_HEIGHT
        ? parsed
        : DEFAULT_TERMINAL_HEIGHT;
    } catch (error) {
      console.warn("Unable to read the terminal height preference:", error);
      return DEFAULT_TERMINAL_HEIGHT;
    }
  }

  const terminalHeight = ref(getStoredTerminalHeight());
  const isResizing = ref(false);
  let startY = 0;
  let startHeight = 0;

  function persistHeight() {
    try {
      localStorage.setItem(
        TERMINAL_HEIGHT_STORAGE_KEY,
        String(terminalHeight.value),
      );
    } catch (error) {
      console.warn("Unable to save the terminal height preference:", error);
    }
  }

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
    persistHeight();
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
    const value = resizeKeyboardValue(event, terminalHeight.value, MIN_TERMINAL_HEIGHT,
      getMaxTerminalHeight(), DEFAULT_TERMINAL_HEIGHT, "ArrowUp", "ArrowDown", TERMINAL_RESIZE_STEP);
    if (value === undefined) return;
    terminalHeight.value = value;
    persistHeight();
  }

  function resetHeight() {
    terminalHeight.value = DEFAULT_TERMINAL_HEIGHT;
    persistHeight();
  }

  function handleWindowResize() {
    if (terminalHeight.value > getMaxTerminalHeight()) {
      terminalHeight.value = clampTerminalHeight(terminalHeight.value);
    }
  }
  onMounted(() => window.addEventListener("resize", handleWindowResize));
  onUnmounted(() => {
    stopResizing();
    window.removeEventListener("resize", handleWindowResize);
  });
  return {
    terminalHeight,
    isResizing,
    getMaxTerminalHeight,
    startResizing,
    handleResizeKeydown,
    resetHeight,
  };
}
