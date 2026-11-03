import { nextTick, onMounted, onUnmounted, type Ref } from "vue";
import { keyboardListIndex } from "../../utils/app/keyboardNavigation";
import { createTypeahead } from "../../utils/app/typeahead";

const menuSelector = ".dropdown-menu, .dropdown-submenu-options, .collection-context-menu, .tab-context-menu, .context-menu-submenu";

export function useMenuKeyboard(root: Ref<HTMLElement | null>) {
  const search = createTypeahead();
  let searchMenu: Element | null = null;
  const items = (menu: Element) => [...menu.querySelectorAll<HTMLElement>("button:not(:disabled), [role=menuitem]:not([aria-disabled=true])")]
    .filter(item => item.closest(menuSelector) === menu && item.getClientRects().length);
  const label = (item: HTMLElement) => item.getAttribute("aria-label") || item.getAttribute("title") ||
    [...item.childNodes].filter(node => !(node instanceof Element && node.matches(".menu-icon, .menu-shortcut, svg")))
      .map(node => node.textContent).join(" ").trim() || item.textContent || "";
  function opener(menu: Element) {
    return menu.parentElement?.querySelector<HTMLElement>(":scope > button, :scope > .dropdown-submenu-toggle");
  }
  async function keydown(event: KeyboardEvent) {
    const target = event.target;
    if (!(target instanceof HTMLElement) || target.matches("input, textarea, [contenteditable=true]") ||
        event.altKey || event.ctrlKey || event.metaKey) return;
    const menu = target.closest(menuSelector);
    if (menu !== searchMenu) { search.reset(); searchMenu = menu; }
    if (!menu) {
      const wrapper = target.closest(".app-menu");
      if (!wrapper || !target.matches("button")) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        search.reset();
        if (!wrapper.querySelector(menuSelector)) target.click();
        await nextTick();
        const opened = wrapper.querySelector(menuSelector);
        const choices = opened ? items(opened) : [];
        choices[event.key === "ArrowUp" ? choices.length - 1 : 0]?.focus();
      } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        const triggers = [...(root.value?.querySelectorAll<HTMLElement>(".app-menu > button") ?? [])].filter(item => item.getClientRects().length);
        const index = keyboardListIndex(event, triggers.indexOf(target), triggers.length);
        if (index !== undefined) { event.preventDefault(); triggers[index]?.focus(); }
      }
      return;
    }
    const choices = items(menu);
    const current = choices.findIndex(item => item === target || item.contains(target));
    if (event.key === "Escape" || event.key === "ArrowLeft") {
      const trigger = opener(menu);
      if (trigger) {
        event.preventDefault();
        event.stopPropagation();
        trigger.click();
        await nextTick();
        trigger.focus();
        search.reset();
      }
      return;
    }
    if (event.key === "ArrowRight") {
      if (target.matches(".dropdown-submenu-toggle, [aria-haspopup=true]")) {
        event.preventDefault();
        if (!target.parentElement?.querySelector(`:scope > :is(${menuSelector})`)) target.click();
        await nextTick();
        const submenu = target.parentElement?.querySelector(`:scope > :is(${menuSelector})`);
        if (submenu) items(submenu)[0]?.focus();
      }
      return;
    }
    let index: number | undefined;
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      search.reset();
      index = keyboardListIndex(event, current, choices.length);
    } else index = search.find(event, choices.map(label), current);
    if (index !== undefined) {
      event.preventDefault();
      event.stopPropagation();
      choices[index]?.focus();
      choices[index]?.scrollIntoView({ block: "nearest" });
    }
  }
  onMounted(() => root.value?.addEventListener("keydown", keydown));
  onUnmounted(() => root.value?.removeEventListener("keydown", keydown));
}
