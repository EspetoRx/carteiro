import { ref, nextTick, watch, onMounted, onBeforeUnmount } from "vue";
import type { TabBarProps } from "../../../types/app/tabBar";

export function useTabScrolling(props: TabBarProps) {
  const scrollContainer = ref<HTMLDivElement | null>(null);
  const canScrollLeft = ref(false);
  const canScrollRight = ref(false);
  const scrollStep = 220;
  let followActiveTab = true;

  function updateScrollButtons() {
    const container = scrollContainer.value;
    if (!container) {
      canScrollLeft.value = false;
      canScrollRight.value = false;
      return;
    }

    if (container.scrollTop !== 0) {
      container.scrollTop = 0;
    }

    const maxScroll = container.scrollWidth - container.clientWidth;
    canScrollLeft.value = container.scrollLeft > 2;
    canScrollRight.value = maxScroll > 2 && container.scrollLeft < maxScroll - 2;
  }

  function scrollTabs(direction: "left" | "right") {
    const container = scrollContainer.value;
    if (!container) return;

    followActiveTab = false;
    const delta = direction === "left" ? -scrollStep : scrollStep;
    container.scrollBy({ left: delta, behavior: "smooth" });
    requestAnimationFrame(updateScrollButtons);
  }

  function handleWheel(e: WheelEvent) {
    if (scrollContainer.value) {
      followActiveTab = false;
      scrollContainer.value.scrollLeft += e.deltaY;
      updateScrollButtons();
    }
  }

  function scrollActiveTabIntoView() {
    const container = scrollContainer.value;
    if (!container) return;

    const activeTabElement = container.querySelector<HTMLElement>(
      `[data-tab-id="${props.activeTabId}"]`,
    );
    if (!activeTabElement) return;

    const containerBounds = container.getBoundingClientRect();
    const activeBounds = activeTabElement.getBoundingClientRect();
    if (activeBounds.left < containerBounds.left) {
      container.scrollTo({
        left:
          container.scrollLeft +
          activeBounds.left -
          containerBounds.left -
          12,
        behavior: "smooth",
      });
    } else if (activeBounds.right > containerBounds.right) {
      container.scrollTo({
        left:
          container.scrollLeft +
          activeBounds.right -
          containerBounds.right +
          12,
        behavior: "smooth",
      });
    }
  }

  onMounted(() => {
    window.addEventListener("resize", updateScrollButtons);
    updateScrollButtons();
  });
  onBeforeUnmount(() => window.removeEventListener("resize", updateScrollButtons));

  watch(
    () => props.tabs.length,
    () => {
      nextTick(updateScrollButtons);
    },
  );

  watch(
    () => props.activeTabId,
    () => {
      followActiveTab = true;
      nextTick(scrollActiveTabIntoView);
    },
  );
  watch(
    [canScrollLeft, canScrollRight],
    () => {
      // Scroll controls change the available width, but must not undo manual scrolling.
      if (followActiveTab) nextTick(scrollActiveTabIntoView);
    },
  );
  return {
    scrollContainer,
    canScrollLeft,
    canScrollRight,
    scrollTabs,
    handleWheel,
    updateScrollButtons,
  };
}
