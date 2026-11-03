import { computed, onUnmounted, ref, type Ref } from "vue";
import { resizeKeyboardValue } from "../../utils/app/resizeKeyboard";

const DEFAULT_PANELS_SPLIT = 50;

function getStoredPanelsSplit(key: string): number {
  if (typeof window === "undefined") return DEFAULT_PANELS_SPLIT;
  try {
    const stored = localStorage.getItem(key);
    const parsed = stored ? parseFloat(stored) : NaN;
    return Number.isFinite(parsed) && parsed >= 15 && parsed <= 85
      ? parsed
      : DEFAULT_PANELS_SPLIT;
  } catch (error) {
    console.warn("Unable to read the panel split preference.", error);
    return DEFAULT_PANELS_SPLIT;
  }
}

export function useResizablePanels(
  isPanelsHorizontal: Ref<boolean>,
  isCompactViewport: Ref<boolean>,
) {
  const panelsSplitVertical = ref(
    getStoredPanelsSplit("carteiro:panels-split-vertical"),
  );
  const panelsSplitHorizontal = ref(
    getStoredPanelsSplit("carteiro:panels-split-horizontal"),
  );
  const isPanelsResizing = ref(false);
  const panelsContainer = ref<HTMLElement | null>(null);
  const currentSplit = computed(() => isPanelsHorizontal.value ? panelsSplitHorizontal : panelsSplitVertical);
  function persistSplit() {
    try {
      localStorage.setItem(
        isPanelsHorizontal.value ? "carteiro:panels-split-horizontal" : "carteiro:panels-split-vertical",
        String(currentSplit.value.value),
      );
    } catch (error) {
      console.warn("Unable to save the panel split preference.", error);
    }
  }

  const panelsSplitStyle = computed(() => {
    if (isCompactViewport.value) return {};
    if (isPanelsHorizontal.value) {
      return {
        "--panels-split-horizontal": `${panelsSplitHorizontal.value}%`,
      };
    }
    return {
      "--panels-split-vertical": `${panelsSplitVertical.value}%`,
    };
  });

  function onPanelsPointerMove(event: PointerEvent) {
    if (!isPanelsResizing.value || !panelsContainer.value) return;

    const rect = panelsContainer.value.getBoundingClientRect();
    if (isPanelsHorizontal.value) {
      if (rect.width <= 0) return;
      const relativeX = event.clientX - rect.left;
      const percent = (relativeX / rect.width) * 100;
      const minPercent = Math.max((140 / rect.width) * 100, 15);
      const maxPercent = Math.min(100 - (140 / rect.width) * 100, 85);
      panelsSplitHorizontal.value = Math.min(
        maxPercent,
        Math.max(minPercent, percent),
      );
    } else {
      if (rect.height <= 0) return;
      const relativeY = event.clientY - rect.top;
      const percent = (relativeY / rect.height) * 100;
      const minPercent = Math.max((90 / rect.height) * 100, 15);
      const maxPercent = Math.min(100 - (90 / rect.height) * 100, 85);
      panelsSplitVertical.value = Math.min(
        maxPercent,
        Math.max(minPercent, percent),
      );
    }
  }

  function stopPanelsResizing() {
    if (!isPanelsResizing.value) return;
    isPanelsResizing.value = false;
    window.removeEventListener("pointermove", onPanelsPointerMove);
    window.removeEventListener("pointerup", stopPanelsResizing);
    window.removeEventListener("pointercancel", stopPanelsResizing);

    persistSplit();
    document.body.style.removeProperty("cursor");
    document.body.style.removeProperty("user-select");
  }

  function startPanelsResizing(event: PointerEvent) {
    if (event.button !== 0 || !panelsContainer.value) return;
    event.preventDefault();
    isPanelsResizing.value = true;
    document.body.style.cursor = isPanelsHorizontal.value
      ? "col-resize"
      : "row-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", onPanelsPointerMove);
    window.addEventListener("pointerup", stopPanelsResizing);
    window.addEventListener("pointercancel", stopPanelsResizing);
  }

  function handlePanelsResizeKeydown(event: KeyboardEvent) {
    const keys = isPanelsHorizontal.value ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
    const split = currentSplit.value;
    const value = resizeKeyboardValue(event, split.value, 15, 85, 50, keys[1], keys[0], 2);
    if (value === undefined) return;
    split.value = value;
    persistSplit();
  }

  function resetPanelsSplit() {
    currentSplit.value.value = DEFAULT_PANELS_SPLIT;
    persistSplit();
  }

  onUnmounted(stopPanelsResizing);

  return {
    panelsSplitVertical,
    panelsSplitHorizontal,
    isPanelsResizing,
    panelsContainer,
    panelsSplitStyle,
    startPanelsResizing,
    handlePanelsResizeKeydown,
    resetPanelsSplit,
  };
}
