import { onMounted, onUnmounted, ref } from "vue";
import type { StatusBarMenu } from "../../../types/app/statusBar";

export function useStatusBarMenus() {
  const openMenu = ref<StatusBarMenu>(null);

  function closeMenus() {
    openMenu.value = null;
  }

  function toggleMenu(menu: Exclude<StatusBarMenu, null>) {
    openMenu.value = openMenu.value === menu ? null : menu;
  }

  function handleDocumentClick(event: MouseEvent) {
    const target = event.target;
    if (
      target instanceof Element &&
      !target.closest(".app-menu") &&
      !target.closest(".footer-workspace-selector")
    ) {
      closeMenus();
    }
  }

  onMounted(() => document.addEventListener("click", handleDocumentClick));
  onUnmounted(() => document.removeEventListener("click", handleDocumentClick));

  return { openMenu, toggleMenu, closeMenus };
}
