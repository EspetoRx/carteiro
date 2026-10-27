import { ref } from "vue";

export function useSessionNavigation() {
  const sessionsList = ref<HTMLElement | null>(null);
  const hasSessionOverflow = ref(false);
  const canScrollSessionsLeft = ref(false);
  const canScrollSessionsRight = ref(false);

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

  return {
    sessionsList,
    hasSessionOverflow,
    canScrollSessionsLeft,
    canScrollSessionsRight,
    updateSessionNavigation,
    scrollSessions,
  };
}
