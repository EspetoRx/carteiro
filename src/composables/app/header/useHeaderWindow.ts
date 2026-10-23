import { onMounted, onUnmounted, ref } from "vue";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { ShortcutPlatform } from "../../../utils/settings/shortcuts";

export function useHeaderWindow(openBrandMenu: () => void) {
  const isDesktop = isTauri();
  const platform: ShortcutPlatform = (() => {
    const value = navigator.platform.toLowerCase();
    if (value.startsWith("mac")) return "macos";
    if (value.startsWith("win")) return "windows";
    return "linux";
  })();

  const isMaximized = ref(false);
  const isFullscreen = ref(false);
  let isChangingWindowSize = false;
  let brandDragTimer: number | null = null;
  let brandDragStarted = false;
  const isBrandDragCursorVisible = ref(false);

  async function toggleFullScreen() {
    if (isDesktop) {
      if (isChangingWindowSize) return;
      isChangingWindowSize = true;
      try {
        const appWindow = getCurrentWindow();
        const nativeFullscreen = await appWindow.isFullscreen();
        const shouldEnterFullscreen = !nativeFullscreen;
        await appWindow.setFullscreen(shouldEnterFullscreen);
        isFullscreen.value = shouldEnterFullscreen;
        return;
      } catch (error) {
        console.error("Unable to toggle native full-screen mode.", error);
        throw error;
      } finally {
        isChangingWindowSize = false;
      }
    }
    if (typeof document === "undefined") throw new Error("Full-screen mode requires a document.");
    if (document.fullscreenElement) await document.exitFullscreen?.();
    else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    else throw new Error("This browser does not support full-screen mode.");
    isFullscreen.value = Boolean(document.fullscreenElement);
  }

  async function minimizeWindow() {
    if (!isDesktop) return;
    try {
      await getCurrentWindow().minimize();
    } catch (error) {
      console.error("Unable to minimize the application window.", error);
    }
  }

  async function startWindowDragging(event?: MouseEvent) {
    if (!isDesktop) return;
    if (event && event.button !== 0) return;
    event?.preventDefault();
    window.getSelection()?.removeAllRanges();

    try {
      await getCurrentWindow().startDragging();
    } catch (error) {
      console.error("Unable to drag the application window.", error);
    }
  }

  function startBrandDragOnHold(event: MouseEvent) {
    if (!isDesktop) return;
    if (event.button !== 0) return;
    if (brandDragTimer !== null) window.clearTimeout(brandDragTimer);
    brandDragStarted = false;
    isBrandDragCursorVisible.value = false;
    brandDragTimer = window.setTimeout(() => {
      brandDragTimer = null;
      brandDragStarted = true;
      isBrandDragCursorVisible.value = true;
      void startWindowDragging();
    }, 250);
  }

  function finishBrandDragHold() {
    if (brandDragTimer !== null) {
      window.clearTimeout(brandDragTimer);
      brandDragTimer = null;
    }

    isBrandDragCursorVisible.value = false;
    if (brandDragStarted) window.setTimeout(() => (brandDragStarted = false), 0);
  }

  function handleBrandMenuClick() {
    if (brandDragStarted) {
      brandDragStarted = false;
      return;
    }
    openBrandMenu();
  }

  async function toggleMaximizeWindow() {
    if (!isDesktop) return;
    if (isChangingWindowSize) return;
    isChangingWindowSize = true;

    try {
      const appWindow = getCurrentWindow();
      const shouldMaximize = !(await appWindow.isMaximized());
      if (shouldMaximize) await appWindow.maximize();
      else await appWindow.unmaximize();
      isMaximized.value = shouldMaximize;
    } catch (error) {
      console.error("Unable to toggle the application window size.", error);
    } finally {
      isChangingWindowSize = false;
    }
  }

  async function toggleWindowControl() {
    if (platform === "macos") await toggleFullScreen();
    else await toggleMaximizeWindow();
  }

  async function closeWindow() {
    if (!isDesktop) return;
    try {
      await getCurrentWindow().close();
    } catch (error) {
      console.error("Unable to close the application window.", error);
    }
  }

  async function quitCarteiro() {
    if (!isDesktop) return;
    try {
      await invoke("quit_application");
    } catch {
      console.error("Unable to quit Carteiro.");
    }
  }


  function handleNativeFullScreenToggle() {
    void toggleFullScreen();
  }

  onMounted(() => {
    window.addEventListener("mouseup", finishBrandDragHold);
    window.addEventListener("carteiro:toggle-full-screen", handleNativeFullScreenToggle);
  });
  onUnmounted(() => {
    window.removeEventListener("mouseup", finishBrandDragHold);
    window.removeEventListener("carteiro:toggle-full-screen", handleNativeFullScreenToggle);
    if (brandDragTimer !== null) window.clearTimeout(brandDragTimer);
  });

  return {
    isDesktop,
    platform,
    isMaximized,
    isFullscreen,
    isBrandDragCursorVisible,
    toggleFullScreen,
    minimizeWindow,
    startWindowDragging,
    startBrandDragOnHold,
    handleBrandMenuClick,
    toggleMaximizeWindow,
    toggleWindowControl,
    closeWindow,
    quitCarteiro,
  };
}
