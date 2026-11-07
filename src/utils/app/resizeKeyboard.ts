export function resizeKeyboardValue(
  event: KeyboardEvent,
  value: number,
  minimum: number,
  maximum: number,
  defaultValue: number,
  increaseKey: string,
  decreaseKey: string,
  step: number,
) {
  let next: number;
  if (event.key === "Home") next = minimum;
  else if (event.key === "End") next = maximum;
  else if (event.key === "Enter") next = defaultValue;
  else if (event.key === increaseKey || event.key === decreaseKey) {
    next = value + (event.key === increaseKey ? 1 : -1) * step * (event.shiftKey ? 5 : 1);
  } else return undefined;
  event.preventDefault();
  return Math.min(maximum, Math.max(minimum, next));
}
