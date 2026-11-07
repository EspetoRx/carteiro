import { computed, ref, watch, nextTick, onMounted, onUnmounted } from "vue";
import { supportsRequestBody } from "../../../types/requests/http";
import { useI18n } from "../../../i18n";
import type { RequestPanelProps, RequestModels } from "../../../types/requests/request";

export function useRequestTabs(props: RequestPanelProps, models: RequestModels) {
  const { t } = useI18n();
  const { queryParams, headerParams, auth, testScript } = models;
  const activeTab = ref<
    | "params"
    | "headers"
    | "body"
    | "auth"
    | "script"
    | "tests"
    | "documentation"
  >("params");

  const tabsContainer = ref<HTMLElement | null>(null);

  const tabsList = ref<HTMLElement | null>(null);

  const tabsMeasure = ref<HTMLElement | null>(null);

  const tabsActions = ref<HTMLElement | null>(null);

  const hasTabOverflow = ref(false);

  const isTabMenuOpen = ref(false);

  const visibleTabIds = ref<string[]>([]);

  const overflowSide = computed(() => {
    const firstVisibleIndex = availableTabs.value.findIndex(
      (tab) => tab.id === visibleTabIds.value[0],
    );
    return firstVisibleIndex > 0 ? "left" : "right";
  });

  const availableTabs = computed(() => [
    {
      id: "params" as const,
      label: t("request.sectionParams"),
      badge:
        queryParams.value.filter((param) => param.enabled).length || undefined,
    },
    {
      id: "headers" as const,
      label: t("request.sectionHeaders"),
      badge:
        headerParams.value.filter((param) => param.enabled).length || undefined,
    },
    ...(supportsRequestBody(props.method)
      ? [{ id: "body" as const, label: t("request.sectionBody") }]
      : []),
    {
      id: "auth" as const,
      label: t("request.sectionAuth"),
      hasIndicator: Boolean(auth.value && auth.value.type !== "none"),
    },
    { id: "script" as const, label: t("request.script") },
    {
      id: "tests" as const,
      label: t("request.sectionTests"),
      badge: testScript.value.trim()
        ? props.testResult
          ? `${props.testResult.assertions.filter((item) => item.passed).length}/${props.testResult.assertions.length}`
          : ""
        : undefined,
      badgeClass: props.testResult
        ? props.testResult.assertions.length &&
          props.testResult.assertions.every((item) => item.passed)
          ? "test-badge-success"
          : "test-badge-error"
        : undefined,
      statusClass: props.testResult
        ? props.testResult.assertions.length &&
          props.testResult.assertions.every((item) => item.passed)
          ? "tests-passed"
          : "tests-failed"
        : undefined,
    },
    { id: "documentation" as const, label: t("app.documentation") },
  ]);

  const overflowTabs = computed(() =>
    availableTabs.value.filter((tab) => !visibleTabIds.value.includes(tab.id)),
  );

  function updateTabOverflow() {
    const container = tabsContainer.value;
    const measure = tabsMeasure.value;
    const actions = tabsActions.value;
    if (!container || !measure || !actions) return;

    const tabs = Array.from(
      measure.querySelectorAll<HTMLElement>("[data-tab-id]"),
    );
    const gap = Number.parseFloat(getComputedStyle(container).columnGap) || 0;
    const actionGap = Number.parseFloat(getComputedStyle(actions).columnGap) || 0;
    const fixedButtons = Array.from(
      actions.querySelectorAll<HTMLElement>(
        ".cookie-manager-shortcut, .panel-layout-toggle",
      ),
    );
    const fixedActionsWidth =
      fixedButtons.reduce((total, button) => total + button.offsetWidth, 0) +
      Math.max(0, fixedButtons.length - 1) * actionGap;
    const tabWidth = (start: number, end: number) =>
      tabs
        .slice(start, end + 1)
        .reduce((total, tab) => total + tab.offsetWidth, 0) +
      Math.max(0, end - start) * gap;
    const availableWidth = container.clientWidth - fixedActionsWidth - gap;
    const totalWidth = tabWidth(0, tabs.length - 1);
    const hasOverflow = totalWidth > availableWidth + 1;
    const tabWidthLimit = hasOverflow
      ? availableWidth - 30 - gap
      : availableWidth;

    let visibleIds = tabs.map((tab) => tab.dataset.tabId!);
    if (hasOverflow) {
      const activeIndex = Math.max(
        0,
        availableTabs.value.findIndex((tab) => tab.id === activeTab.value),
      );
      let bestStart = activeIndex;
      let bestEnd = activeIndex;
      let bestCount = 0;
      let bestCenterDistance = Number.POSITIVE_INFINITY;

      for (let start = 0;start <= activeIndex;start += 1) {
        for (let end = activeIndex;end < tabs.length;end += 1) {
          const width = tabWidth(start, end);
          if (width > tabWidthLimit) break;
          const count = end - start + 1;
          const activeCenter =
            tabWidth(start, activeIndex - 1) +
            (activeIndex > start ? gap : 0) +
            tabs[activeIndex].offsetWidth / 2;
          const centerDistance = Math.abs(activeCenter - width / 2);
          if (
            count > bestCount ||
            (count === bestCount && centerDistance < bestCenterDistance)
          ) {
            bestStart = start;
            bestEnd = end;
            bestCount = count;
            bestCenterDistance = centerDistance;
          }
        }
      }
      visibleIds = tabs
        .slice(bestStart, bestEnd + 1)
        .map((tab) => tab.dataset.tabId!);
    }

    hasTabOverflow.value = hasOverflow;
    visibleTabIds.value = visibleIds;
    if (!hasTabOverflow.value) isTabMenuOpen.value = false;
  }

  function handleDocumentClick(event: MouseEvent) {
    if (!(event.target as HTMLElement).closest(".tabs")) {
      isTabMenuOpen.value = false;
    }
  }

  let tabsResizeObserver: ResizeObserver | undefined;
  let tabsMutationObserver: MutationObserver | undefined;
  onMounted(() => {
    tabsResizeObserver = new ResizeObserver(updateTabOverflow);
    if (tabsContainer.value) tabsResizeObserver.observe(tabsContainer.value);
    if (tabsMeasure.value) {
      tabsMutationObserver = new MutationObserver(updateTabOverflow);
      tabsMutationObserver.observe(tabsMeasure.value, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    }
    document.addEventListener("click", handleDocumentClick);
    nextTick(updateTabOverflow);
  });

  onUnmounted(() => {
    tabsResizeObserver?.disconnect();
    tabsMutationObserver?.disconnect();
    document.removeEventListener("click", handleDocumentClick);
  });

  watch([availableTabs, activeTab], async () => {
    await nextTick();
    updateTabOverflow();
  });

  // Volta para Params quando o novo método não permite um body.
  watch(
    () => props.method,
    (newMethod) => {
      if (
        !supportsRequestBody(newMethod) &&
        activeTab.value === "body"
      ) {
        activeTab.value = "params";
      }
    },
  );

  return {
    activeTab,
    tabsContainer,
    tabsList,
    tabsMeasure,
    tabsActions,
    hasTabOverflow,
    isTabMenuOpen,
    visibleTabIds,
    overflowSide,
    availableTabs,
    overflowTabs,
  };
}
