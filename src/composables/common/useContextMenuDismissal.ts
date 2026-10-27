import { onBeforeUnmount, onMounted } from "vue";

interface ContextMenuDismissalOptions {
  isOpen: () => boolean;
  close: () => void;
  menuSelector: string;
}

export function useContextMenuDismissal({
  isOpen,
  close,
  menuSelector,
}: ContextMenuDismissalOptions) {
  function closeWhenOutside(event: Event) {
    if (!isOpen()) return;
    const target = event.target;
    if (target instanceof Element && target.closest(menuSelector)) return;
    close();
  }

  function closeOnEscape(event: KeyboardEvent) {
    if (
      (event.key !== "Escape" &&
        event.key !== "Esc" &&
        event.code !== "Escape" &&
        event.keyCode !== 27) ||
      !isOpen()
    ) return;
    event.preventDefault();
    close();
  }

  onMounted(() => {
    document.addEventListener("pointerdown", closeWhenOutside, true);
    // WebKitGTK does not emit pointer events for native mouse clicks.
    document.addEventListener("mousedown", closeWhenOutside, true);
    document.addEventListener("contextmenu", closeWhenOutside, true);
    document.addEventListener("keydown", closeOnEscape, true);
  });

  onBeforeUnmount(() => {
    document.removeEventListener("pointerdown", closeWhenOutside, true);
    document.removeEventListener("mousedown", closeWhenOutside, true);
    document.removeEventListener("contextmenu", closeWhenOutside, true);
    document.removeEventListener("keydown", closeOnEscape, true);
  });
}
