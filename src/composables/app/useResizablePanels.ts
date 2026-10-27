import { computed, onUnmounted, ref, type Ref } from "vue";

const DEFAULT_PANELS_SPLIT = 50;

function getStoredPanelsSplit(key: string): number {
  if (typeof window === "undefined") return DEFAULT_PANELS_SPLIT;
  try {
    const stored = localStorage.getItem(key);
    const parsed = stored ? parseFloat(stored) : NaN;
    return Number.isFinite(parsed) && parsed >= 15 && parsed <= 85
      ? parsed
      : DEFAULT_PANELS_SPLIT;
  } catch {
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

    try {
      if (isPanelsHorizontal.value) {
        localStorage.setItem(
          "carteiro:panels-split-horizontal",
          String(panelsSplitHorizontal.value),
        );
      } else {
        localStorage.setItem(
          "carteiro:panels-split-vertical",
          String(panelsSplitVertical.value),
        );
      }
    } catch {
      // Ignore localStorage errors
    }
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
    if (isPanelsHorizontal.value) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const delta = event.key === "ArrowRight" ? 2 : -2;
      panelsSplitHorizontal.value = Math.min(
        85,
        Math.max(15, panelsSplitHorizontal.value + delta),
      );
      try {
        localStorage.setItem(
          "carteiro:panels-split-horizontal",
          String(panelsSplitHorizontal.value),
        );
      } catch {}
    } else {
      if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
      event.preventDefault();
      const delta = event.key === "ArrowDown" ? 2 : -2;
      panelsSplitVertical.value = Math.min(
        85,
        Math.max(15, panelsSplitVertical.value + delta),
      );
      try {
        localStorage.setItem(
          "carteiro:panels-split-vertical",
          String(panelsSplitVertical.value),
        );
      } catch {}
    }
  }

  function resetPanelsSplit() {
    if (isPanelsHorizontal.value) {
      panelsSplitHorizontal.value = DEFAULT_PANELS_SPLIT;
      try {
        localStorage.setItem(
          "carteiro:panels-split-horizontal",
          String(DEFAULT_PANELS_SPLIT),
        );
      } catch {}
    } else {
      panelsSplitVertical.value = DEFAULT_PANELS_SPLIT;
      try {
        localStorage.setItem(
          "carteiro:panels-split-vertical",
          String(DEFAULT_PANELS_SPLIT),
        );
      } catch {}
    }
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
