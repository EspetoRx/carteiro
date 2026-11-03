import { ref, onMounted, onBeforeUnmount, reactive } from "vue";
import { resizeKeyboardValue } from "../../utils/app/resizeKeyboard";

export function useSettingsNavigation() {
  const SETTINGS_NAV_WIDTH_KEY = "carteiro-settings-navigation-width";

  const minimumNavigationWidth = 140;

  const maximumNavigationWidth = 360;

  function readNavigationWidth() {
    try {
      const storedWidth = Number(localStorage.getItem(SETTINGS_NAV_WIDTH_KEY));
      if (!Number.isFinite(storedWidth) || storedWidth === 0) return 176;
      return Math.min(
        maximumNavigationWidth,
        Math.max(minimumNavigationWidth, storedWidth),
      );
    } catch (error) {
      console.error("Unable to read settings navigation width.", error);
      return 176;
    }
  }

  const settingsNavigationWidth = ref(readNavigationWidth());

  const settingsLayout = ref<HTMLElement | null>(null);

  const settingsNavigation = ref<HTMLElement | null>(null);

  const isCompactNavigation = ref(false);

  const canScrollNavigationBackward = ref(false);

  const canScrollNavigationForward = ref(false);

  let resizeStartX = 0;

  let resizeStartWidth = settingsNavigationWidth.value;

  let isResizingNavigation = false;

  let navigationResizeObserver: ResizeObserver | null = null;

  let navigationItemsResizeObserver: ResizeObserver | null = null;

  function getMaximumNavigationWidth() {
    const layoutWidth = settingsLayout.value?.clientWidth ?? 720;
    return Math.max(
      minimumNavigationWidth,
      Math.min(maximumNavigationWidth, layoutWidth - 320),
    );
  }

  function updateNavigationWidth(width: number) {
    settingsNavigationWidth.value = Math.min(
      getMaximumNavigationWidth(),
      Math.max(minimumNavigationWidth, width),
    );
  }

  function resizeNavigation(event: PointerEvent) {
    updateNavigationWidth(resizeStartWidth + event.clientX - resizeStartX);
  }

  function persistNavigationWidth() {
    try {
      localStorage.setItem(
        SETTINGS_NAV_WIDTH_KEY,
        String(settingsNavigationWidth.value),
      );
    } catch (error) {
      console.error("Unable to save settings navigation width.", error);
    }
  }

  function stopResizingNavigation() {
    if (!isResizingNavigation) return;
    isResizingNavigation = false;
    window.removeEventListener("pointermove", resizeNavigation);
    window.removeEventListener("pointerup", stopResizingNavigation);
    window.removeEventListener("pointercancel", stopResizingNavigation);
    persistNavigationWidth();
  }

  function startResizingNavigation(event: PointerEvent) {
    if (event.button !== 0) return;
    event.preventDefault();
    isResizingNavigation = true;
    resizeStartX = event.clientX;
    resizeStartWidth = settingsNavigationWidth.value;
    window.addEventListener("pointermove", resizeNavigation);
    window.addEventListener("pointerup", stopResizingNavigation);
    window.addEventListener("pointercancel", stopResizingNavigation);
  }

  function handleNavigationResizeKeydown(event: KeyboardEvent) {
    const value = resizeKeyboardValue(event, settingsNavigationWidth.value, minimumNavigationWidth,
      getMaximumNavigationWidth(), 176, "ArrowRight", "ArrowLeft", 16);
    if (value === undefined) return;
    updateNavigationWidth(value);
    persistNavigationWidth();
  }

  function updateNavigationScrollControls() {
    const navigation = settingsNavigation.value;
    if (!navigation) {
      canScrollNavigationBackward.value = false;
      canScrollNavigationForward.value = false;
      return;
    }
    canScrollNavigationBackward.value = navigation.scrollLeft > 1;
    canScrollNavigationForward.value =
      navigation.scrollLeft + navigation.clientWidth < navigation.scrollWidth - 1;
  }

  function scrollNavigation(direction: -1 | 1) {
    const navigation = settingsNavigation.value;
    if (!navigation) return;
    navigation.scrollBy({
      left: direction * Math.max(120, navigation.clientWidth * 0.7),
      behavior: "smooth",
    });
  }

  onMounted(() => {
    const layout = settingsLayout.value;
    if (!layout) return;

    navigationResizeObserver = new ResizeObserver(([entry]) => {
      isCompactNavigation.value = entry.contentRect.width <= 680;
      requestAnimationFrame(updateNavigationScrollControls);
    });
    navigationResizeObserver.observe(layout);

    const navigation = settingsNavigation.value;
    if (navigation) {
      navigationItemsResizeObserver = new ResizeObserver(updateNavigationScrollControls);
      navigationItemsResizeObserver.observe(navigation);
    }
    updateNavigationScrollControls();
  });

  onBeforeUnmount(() => {
    navigationResizeObserver?.disconnect();
    navigationItemsResizeObserver?.disconnect();
    stopResizingNavigation();
  });

  return reactive({
    minimumNavigationWidth,
    settingsNavigationWidth,
    settingsLayout,
    settingsNavigation,
    isCompactNavigation,
    canScrollNavigationBackward,
    canScrollNavigationForward,
    getMaximumNavigationWidth,
    startResizingNavigation,
    handleNavigationResizeKeydown,
    updateNavigationScrollControls,
    scrollNavigation,
  });
}
