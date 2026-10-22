import { computed, onMounted, onUnmounted, ref, nextTick } from "vue";
import { emit, listen, type UnlistenFn } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { useI18n } from "../../i18n";
import { getShortcutBinding, matchesShortcut, shortcutDefinitions, useShortcuts } from "../../utils/settings/shortcuts";
import { isDesktopRuntime } from "../../utils/requests/httpTransport";

export function useAppStartup(options: {
  nativeMenuActions: Record<string, () => void>;
  onDynamicMenuAction: (action: string, id: string) => void;
  onResize: () => void;
  restoreFileSessions: () => Promise<void>;
  onFileRecoveryError: (error: unknown) => void;
}) {
  const { t } = useI18n();
  const isDesktop = isDesktopRuntime();
  const isAppReady = ref(!isDesktop);
  const isAppLoadingVisible = ref(isDesktop);
  const loadingProgress = ref(15);
  const loadingStatusText = computed(() => t("app.loading"));
  const { syncNativeShortcuts } = useShortcuts();
  let unlistenNativeMenu: UnlistenFn | undefined;

  function handleMenuShortcut(event: KeyboardEvent) {
    const tabAction = shortcutDefinitions.find((item) =>
      ["rename-tab", "duplicate-tab"].includes(item.id) &&
      matchesShortcut(getShortcutBinding(item.id), event),
    );
    if (!event.repeat && tabAction) {
      event.preventDefault();
      dispatchNativeMenu(tabAction.action);
      return;
    }

    if (!isDesktop) {
      const definition = shortcutDefinitions.find((item) =>
        [
          "about-carteiro",
          "open-documentation",
          "release-notes",
          "new-request",
          "paste-request",
          "close-request",
          "close-all-requests",
          "open-request",
          "save-request",
          "save-multiple-requests",
          "save-to-collection",
          "cookie-manager",
          "new-workspace",
          "import-workspace",
          "next-workspace",
          "previous-workspace",
          "export-workspace",
          "delete-workspace",
          "new-environment",
          "add-variable",
          "next-environment",
          "previous-environment",
          "import-environment",
          "export-active-environment",
          "delete-active-environment",
          "new-flow",
          "import-flow",
        ].includes(item.id) &&
        matchesShortcut(getShortcutBinding(item.id), event),
      );
      if (!event.repeat && definition) {
        event.preventDefault();
        dispatchNativeMenu(definition.action);
      }
      return;
    }
    const platform = navigator.platform.toLowerCase();
    const quitModifier = !platform.startsWith("mac") && event.ctrlKey;
    const otherModifier = platform.startsWith("mac") ? event.ctrlKey : event.metaKey;
    if (
      event.key.toLowerCase() === "q" &&
      quitModifier &&
      !otherModifier &&
      !event.altKey &&
      !event.shiftKey &&
      !event.repeat
    ) {
      event.preventDefault();
      void invoke("quit_application").catch((error) => {
        console.error("Unable to quit Carteiro with the keyboard shortcut.", error);
      });
      return;
    }

    if (!platform.includes("linux") || !event.ctrlKey || event.repeat) return;
    const definition = shortcutDefinitions.find((item) =>
      matchesShortcut(getShortcutBinding(item.id, "linux"), event),
    );
    if (!definition) return;
    event.preventDefault();
    void emit("native-menu", definition.action).catch((error) => {
      console.error("Unable to run the application menu shortcut.", error);
    });
  }

  function dispatchNativeMenu(payload: string) {
    const action = options.nativeMenuActions[payload];
    if (action) {
      action();
      return;
    }
    const language = payload.match(/^native-menu:language-(.+)$/);
    if (language) {
      options.onDynamicMenuAction("language", language[1]);
      return;
    }
    const [, dynamicAction, id] =
      payload.match(/^native-menu:([a-z-]+):(.+)$/) || [];
    if (id) options.onDynamicMenuAction(dynamicAction, id);
  }

  onMounted(async () => {
    const safetyTimeout = setTimeout(() => {
      loadingProgress.value = 100;
      isAppReady.value = true;
      isAppLoadingVisible.value = false;
    }, 500);

    try {
      loadingProgress.value = 30;
      window.addEventListener("keydown", handleMenuShortcut);
      window.addEventListener("resize", options.onResize);
      options.onResize();
      loadingProgress.value = 50;
      await syncNativeShortcuts();

      try {
        unlistenNativeMenu = await listen<string>("native-menu", (event) => {
          dispatchNativeMenu(event.payload);
        });
      } catch {
        // Web preview fallback
      }

      await nextTick();
      try {
        loadingProgress.value = 75;
        await options.restoreFileSessions();
      } catch (error) {
        console.error("Unable to restore persisted file sessions:", error);
        options.onFileRecoveryError(error);
      }
    } finally {
      clearTimeout(safetyTimeout);
      if (isDesktop) {
        const totalTestMs = 1000;
        const intervalMs = 100;
        const stepIncrement =
          (100 - loadingProgress.value) / (totalTestMs / intervalMs);
        await new Promise<void>((resolve) => {
          const timer = setInterval(() => {
            loadingProgress.value = Math.min(
              100,
              loadingProgress.value + stepIncrement,
            );
            if (loadingProgress.value >= 100) {
              clearInterval(timer);
              resolve();
            }
          }, intervalMs);
        });
      } else {
        loadingProgress.value = 100;
      }
      await nextTick();
      isAppReady.value = true;
      if (isDesktop) {
        setTimeout(() => {
          isAppLoadingVisible.value = false;
        }, 500);
      } else {
        isAppLoadingVisible.value = false;
      }
    }
  });

  onUnmounted(() => {
    window.removeEventListener("keydown", handleMenuShortcut);
    window.removeEventListener("resize", options.onResize);
    unlistenNativeMenu?.();
  });

  return {
    isAppReady,
    isAppLoadingVisible,
    loadingProgress,
    loadingStatusText,
  };
}
