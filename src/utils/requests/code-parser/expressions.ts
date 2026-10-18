

export function decodeString(value: string) {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    const inner = trimmed.slice(1, -1);
    if (trimmed.startsWith('"')) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return inner.replace(/\\"/g, '"').replace(/\\\\/g, "\\");
      }
    }
    return inner.replace(/\\'/g, "'").replace(/\\\\/g, "\\");
  }
  return trimmed;
}

export function decodeShellString(value: string) {
  if (value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replace(/'\\''/g, "'");
  }
  return decodeString(value);
}

export function tokenizeShellLine(line: string) {
  const tokens: string[] = [];
  let token = "";
  let quote = "";
  for (let index = 0;index < line.length;index++) {
    const char = line[index];
    if (quote === "'") {
      if (char === "'") quote = "";
      else token += char;
      continue;
    }
    if (char === "\\") {
      if (index + 1 < line.length) token += line[++index];
      continue;
    }
    if (quote === '"') {
      if (char === '"') quote = "";
      else token += char;
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
    } else if (/\s/.test(char)) {
      if (token) tokens.push(token);
      token = "";
    } else {
      token += char;
    }
  }
  if (token) tokens.push(token);
  return tokens;
}

export function scanExpression(source: string, start: number) {
  let index = start;
  while (/\s/.test(source[index] || "")) index++;
  const opening = source[index];
  if (opening === '"' || opening === "'") {
    const quote = opening;
    let escaped = false;
    for (let cursor = index + 1;cursor < source.length;cursor++) {
      const char = source[cursor];
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) return source.slice(index, cursor + 1);
    }
    return source.slice(index);
  }
  if (opening === "{" || opening === "[") {
    const stack = [opening === "{" ? "}" : "]"];
    let quote = "";
    let escaped = false;
    for (let cursor = index + 1;cursor < source.length;cursor++) {
      const char = source[cursor];
      if (quote) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === quote) quote = "";
        continue;
      }
      if (char === '"' || char === "'") quote = char;
      else if (char === "{") stack.push("}");
      else if (char === "[") stack.push("]");
      else if (char === stack[stack.length - 1]) {
        stack.pop();
        if (!stack.length) return source.slice(index, cursor + 1);
      }
    }
    return source.slice(index);
  }
  if (opening === "(") {
    let depth = 1;
    let quote = "";
    let escaped = false;
    for (let cursor = index + 1;cursor < source.length;cursor++) {
      const char = source[cursor];
      if (quote) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === quote) quote = "";
        continue;
      }
      if (char === '"' || char === "'") quote = char;
      else if (char === "(") depth++;
      else if (char === ")") {
        depth--;
        if (depth === 0) return source.slice(index, cursor + 1);
      }
    }
    return source.slice(index);
  }
  const end = source.slice(index).search(/[,\r\n);]/);
  return source.slice(index, end < 0 ? undefined : index + end).trim();
}

export function literalFromExpression(expression: string) {
  const value = expression.trim();
  if (!value) return "";
  if (value.startsWith('"') || value.startsWith("'")) return decodeString(value);
  return value;
}
