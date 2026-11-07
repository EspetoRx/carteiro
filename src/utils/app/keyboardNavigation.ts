export function keyboardListIndex(event: KeyboardEvent, index: number, length: number) {
  if (!length || event.altKey || event.ctrlKey || event.metaKey) return undefined;
  if (event.key === "Home") return 0;
  if (event.key === "End") return length - 1;
  if (event.key === "ArrowRight" || event.key === "ArrowDown") return (index + 1) % length;
  if (event.key === "ArrowLeft" || event.key === "ArrowUp") return (index - 1 + length) % length;
  return undefined;
}
