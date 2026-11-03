import { nextTick, onMounted, onUnmounted, type Ref } from "vue";
import { keyboardListIndex } from "../../utils/app/keyboardNavigation";
import { createTypeahead } from "../../utils/app/typeahead";

export function useTreeKeyboard(root: Ref<HTMLElement | null>) {
  const search = createTypeahead();
  let observer: MutationObserver | undefined;
  const items = () => [...(root.value?.querySelectorAll<HTMLElement>("[role=treeitem], [data-navigation-item]") ?? [])]
    .filter(item => item.getClientRects().length && !item.matches(":disabled, [aria-disabled=true]"));
  function focus(item?: HTMLElement) {
    if (!item) return;
    items().forEach(entry => entry.tabIndex = entry === item ? 0 : -1);
    item.focus();
    item.scrollIntoView({ block: "nearest" });
  }
  function reconcile() {
    const choices = items();
    const active = choices.find(item => item === document.activeElement) || choices.find(item => item.tabIndex === 0) || choices[0];
    choices.forEach(item => item.tabIndex = item === active ? 0 : -1);
  }
  function focusin(event: FocusEvent) {
    if (event.target instanceof HTMLElement && items().includes(event.target)) {
      items().forEach(item => item.tabIndex = item === event.target ? 0 : -1);
    }
  }
  async function keydown(event: KeyboardEvent) {
    const target = event.target;
    const choices = items();
    if (!(target instanceof HTMLElement) || !choices.includes(target) ||
        event.altKey || event.ctrlKey || event.metaKey) return;
    const current = choices.indexOf(target);
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      target.click();
      return;
    }
    if (event.key === "F10" && event.shiftKey || event.key === "ContextMenu") {
      event.preventDefault();
      const rect = target.getBoundingClientRect();
      target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: rect.left, clientY: rect.bottom }));
      await nextTick();
      document.querySelector<HTMLElement>(".collection-context-menu button")?.focus();
      return;
    }
    if (event.key === "ArrowRight" && target.hasAttribute("aria-expanded")) {
      event.preventDefault();
      if (target.getAttribute("aria-expanded") === "false") target.click();
      else {
        await nextTick();
        focus(items().find(item => item.dataset.treeParent === target.dataset.treeId));
      }
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (target.getAttribute("aria-expanded") === "true") target.click();
      else focus(choices.find(item => item.dataset.treeId === target.dataset.treeParent));
      return;
    }
    let index: number | undefined;
    if (["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
      search.reset();
      index = keyboardListIndex(event, current, choices.length);
    } else index = search.find(event, choices.map(item => item.getAttribute("aria-label") || item.textContent || ""), current);
    if (index !== undefined) { event.preventDefault(); focus(choices[index]); }
  }
  onMounted(() => {
    reconcile();
    root.value?.addEventListener("keydown", keydown);
    root.value?.addEventListener("focusin", focusin);
    observer = new MutationObserver(reconcile);
    if (root.value) observer.observe(root.value, { childList: true, subtree: true });
  });
  onUnmounted(() => {
    observer?.disconnect();
    root.value?.removeEventListener("keydown", keydown);
    root.value?.removeEventListener("focusin", focusin);
  });
}
