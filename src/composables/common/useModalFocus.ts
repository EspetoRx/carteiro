import { nextTick, onUnmounted, watch, type Ref } from "vue";

const dialogs: HTMLElement[] = [];
const inertElements = new Map<HTMLElement, { count: number; original: boolean }>();
const topDialog = () => dialogs[dialogs.length - 1];
const focusableSelector = 'button, input, select, textarea, a[href], [tabindex], [contenteditable="true"]';

function focusable(dialog: HTMLElement) {
  return [...dialog.querySelectorAll<HTMLElement>(focusableSelector)].filter(
    element => element.tabIndex >= 0 && !element.matches(":disabled") &&
      !element.closest("[inert]") && element.getClientRects().length > 0,
  );
}

export function useModalFocus(dialog: Ref<HTMLElement | null>, isOpen: () => boolean, close: () => void) {
  let opener: HTMLElement | null = null;
  let current: HTMLElement | null = null;
  let inertSiblings: HTMLElement[] = [];
  let observer: MutationObserver | undefined;

  function release() {
    if (!current) return;
    const wasTop = topDialog() === current;
    dialogs.splice(dialogs.indexOf(current), 1);
    for (const element of inertSiblings) {
      const state = inertElements.get(element);
      if (!state) continue;
      if (--state.count === 0) {
        element.inert = state.original;
        inertElements.delete(element);
      }
    }
    inertSiblings = [];
    current = null;
    observer?.disconnect();
    observer = undefined;
    document.removeEventListener("keydown", keydown, true);
    document.removeEventListener("focusin", focusin, true);
    if (wasTop && opener?.isConnected && !opener.closest("[inert]")) opener.focus();
    else if (wasTop) {
      const top = topDialog();
      if (top) (focusable(top)[0] ?? top).focus();
    }
  }

  function focusin(event: FocusEvent) {
    if (current && topDialog() === current && event.target instanceof Node && !current.contains(event.target)) {
      (focusable(current)[0] ?? current).focus();
    }
  }

  function keydown(event: KeyboardEvent) {
    if (!current || topDialog() !== current) return;
    if (event.key === "Escape" && !event.defaultPrevented) {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === "Tab") {
      const elements = focusable(current);
      const first = elements[0] ?? current;
      const last = elements[elements.length - 1] ?? current;
      if (!elements.length || document.activeElement === current || (event.shiftKey && document.activeElement === first) ||
          (!event.shiftKey && document.activeElement === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    }
  }

  watch(isOpen, async open => {
    if (!open) { release(); return; }
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    await nextTick();
    if (!isOpen() || !dialog.value || current) return;
    current = dialog.value;
    dialogs.push(current);
    let branch: HTMLElement = current;
    while (branch.parentElement) {
      for (const sibling of branch.parentElement.children) {
        if (!(sibling instanceof HTMLElement) || sibling === branch || sibling.matches("script, style, link")) continue;
        const state = inertElements.get(sibling) ?? { count: 0, original: sibling.inert };
        state.count++;
        inertElements.set(sibling, state);
        sibling.inert = true;
        inertSiblings.push(sibling);
      }
      branch = branch.parentElement;
    }
    document.addEventListener("keydown", keydown, true);
    document.addEventListener("focusin", focusin, true);
    observer = new MutationObserver(() => {
      if (current && topDialog() === current &&
          (!current.contains(document.activeElement) || document.activeElement?.matches(":disabled"))) {
        (focusable(current)[0] ?? current).focus();
      }
    });
    observer.observe(current, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "hidden"] });
    if (!current.contains(document.activeElement)) {
      (current.querySelector<HTMLElement>("[autofocus]") ??
        focusable(current).find(element => element.matches("input, textarea, select, .save-choice-secondary")) ??
        focusable(current)[0] ?? current).focus();
    }
  }, { immediate: true, flush: "post" });
  onUnmounted(release);
}
