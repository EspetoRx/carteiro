import { ref, nextTick, watch, onMounted, onBeforeUnmount } from "vue";
import type { TabBarProps } from "../../../types/app/tabBar";

export function useTabScrolling(props: TabBarProps) {
  const scrollContainer = ref<HTMLDivElement | null>(null);
  const canScrollLeft = ref(false);
  const canScrollRight = ref(false);
  const scrollStep = 220;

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

    const delta = direction === "left" ? -scrollStep : scrollStep;
    container.scrollBy({ left: delta, behavior: "smooth" });
    requestAnimationFrame(updateScrollButtons);
  }

  function handleWheel(e: WheelEvent) {
    if (scrollContainer.value) {
      scrollContainer.value.scrollLeft += e.deltaY;
      updateScrollButtons();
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
      nextTick(() => {
        const container = scrollContainer.value;
        if (!container) return;

        const activeTabElement = container.querySelector<HTMLElement>(
          `[data-tab-id="${props.activeTabId}"]`,
        );

        if (activeTabElement) {
          const left = activeTabElement.offsetLeft;
          const width = activeTabElement.offsetWidth;
          const containerWidth = container.clientWidth;

          if (left < container.scrollLeft) {
            container.scrollTo({ left: left - 12, behavior: "smooth" });
          } else if (left + width > container.scrollLeft + containerWidth) {
            container.scrollTo({
              left: left + width - containerWidth + 12,
              behavior: "smooth",
            });
          }
        }

        updateScrollButtons();
      });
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
