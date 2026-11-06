import { computed, onMounted, onUnmounted, ref, nextTick } from "vue";
import { emit, listen, type UnlistenFn } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useI18n } from "../../i18n";
import { getShortcutBinding, matchesShortcut, shortcutDefinitions, useShortcuts } from "../../utils/settings/shortcuts";
import { isDesktopRuntime } from "../../utils/requests/httpTransport";

const savedWindowSizeKey = "carteiro.window-size.v5";
const defaultWindowSize = { width: 1300, height: 850 };
const normalWindowMinSize = { width: 320, height: 480 };
const windowResizeAttempts = 4;

export function useAppStartup(options: {
  nativeMenuActions: Record<string, () => void>;
  onDynamicMenuAction: (action: string, id: string) => void;
  onResize: () => void;
  restoreFileSessions: () => Promise<void>;
  onFileRecoveryError: (error: unknown) => void;
}) {
  const { t } = useI18n();
  const isDesktop = isDesktopRuntime();
  const isWindowsDesktop = isDesktop && navigator.platform.toLowerCase().startsWith("win");
  const isAppReady = ref(!isDesktop);
  const isAppLoadingVisible = ref(isDesktop);
  const loadingProgress = ref(15);
  const loadingStatusText = computed(() => t("app.loading"));
  const { syncNativeShortcuts } = useShortcuts();
  let unlistenNativeMenu: UnlistenFn | undefined;
  let unlistenWindowResize: UnlistenFn | undefined;
  let canPersistWindowSize = false;

  async function prepareDesktopWindow() {
    const appWindow = getCurrentWindow();
    unlistenWindowResize = await appWindow.onResized(async (event) => {
      if (!canPersistWindowSize) return;

      try {
        const currentSize = await appWindow.innerSize();
        if (
          currentSize.width !== event.payload.width ||
          currentSize.height !== event.payload.height
        ) {
          return;
        }

        const logicalSize = event.payload.toLogical(
          await appWindow.scaleFactor(),
        );
        if (
          logicalSize.width < normalWindowMinSize.width ||
          logicalSize.height < normalWindowMinSize.height
        ) {
          return;
        }
        localStorage.setItem(
          savedWindowSizeKey,
          JSON.stringify({
            width: logicalSize.width,
            height: logicalSize.height,
          }),
        );
      } catch (error) {
        console.error("Unable to persist the application window size.", error);
      }
    });
  }

  async function applyDesktopWindowSize(size: {
    width: number;
    height: number;
  }) {
    const appWindow = getCurrentWindow();

    for (let attempt = 0; attempt < windowResizeAttempts; attempt += 1) {
      await invoke("resize_main_window", {
        width: size.width,
        height: size.height,
      });
      await new Promise<void>((resolve) => window.setTimeout(resolve, 100));

      const actual = (await appWindow.innerSize()).toLogical(
        await appWindow.scaleFactor(),
      );
      if (
        Math.abs(actual.width - size.width) <= 1 &&
        Math.abs(actual.height - size.height) <= 1
      ) {
        return;
      }
    }

    const actual = (await appWindow.innerSize()).toLogical(
      await appWindow.scaleFactor(),
    );
    throw new Error(
      `Could not resize the desktop window to ${size.width}x${size.height}; actual size is ${Math.round(actual.width)}x${Math.round(actual.height)}.`,
    );
  }

  async function restoreDesktopWindowSize() {
    let size = defaultWindowSize;

    try {
      const savedSize = localStorage.getItem(savedWindowSizeKey);
      if (savedSize) {
        const parsedSize: unknown = JSON.parse(savedSize);
        if (
          typeof parsedSize === "object" &&
          parsedSize !== null &&
          "width" in parsedSize &&
          "height" in parsedSize &&
          typeof parsedSize.width === "number" &&
          Number.isFinite(parsedSize.width) &&
          typeof parsedSize.height === "number" &&
          Number.isFinite(parsedSize.height) &&
          parsedSize.width >= normalWindowMinSize.width &&
          parsedSize.height >= normalWindowMinSize.height
        ) {
          size = { width: parsedSize.width, height: parsedSize.height };
        }
      }
    } catch (error) {
      console.error("Unable to read the saved application window size.", error);
    }

    try {
      await applyDesktopWindowSize(size);
      canPersistWindowSize = true;
    } catch (error) {
      console.error("Unable to restore the saved application window size.", error);
      try {
        await applyDesktopWindowSize(defaultWindowSize);
        canPersistWindowSize = true;
      } catch (error) {
        console.error("Unable to apply the default application window size.", error);
      }
    }
  }

  function handleMenuShortcut(event: KeyboardEvent) {
    if (event.defaultPrevented) return;
    if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
      if (shortcutDefinitions.some(item => matchesShortcut(getShortcutBinding(item.id), event))) event.preventDefault();
      return;
    }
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
    if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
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
    try {
      if (isDesktop) {
        await prepareDesktopWindow();
      }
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
      if (isDesktop) {
        await restoreDesktopWindowSize();
      }
      isAppReady.value = true;
      if (isWindowsDesktop) {
        await nextTick();
        try {
          await invoke("show_main_window");
        } catch (error) {
          console.error("Unable to show the prepared Windows application window.", error);
          await getCurrentWindow().show();
        }
      }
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
    unlistenWindowResize?.();
  });

  return {
    isAppReady,
    isAppLoadingVisible,
    loadingProgress,
    loadingStatusText,
  };
}
