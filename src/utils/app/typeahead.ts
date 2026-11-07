export function createTypeahead() {
  let buffer = "";
  let lastTime = 0;
  const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return {
    reset() { buffer = ""; lastTime = 0; },
    find(event: KeyboardEvent, labels: string[], current: number, now = Date.now()) {
      if ([...event.key].length !== 1 || event.key === " " || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return undefined;
      if (now - lastTime > 700) buffer = "";
      lastTime = now;
      buffer += normalize(event.key);
      const characters = [...buffer];
      const repeated = characters.every(character => character === characters[0]);
      const query = repeated ? characters[0] : buffer;
      const start = repeated ? current + 1 : Math.max(current, 0);
      for (let offset = 0; offset < labels.length; offset++) {
        const index = (start + offset) % labels.length;
        if (normalize(labels[index].trim()).startsWith(query)) return index;
      }
      return undefined;
    },
  };
}
