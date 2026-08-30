function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

export function getCollectionColor(id?: string): string {
  if (!id) return "#61afef";

  const hue = hashString(id) % 360;
  return `hsl(${hue} 75% 60%)`;
}
