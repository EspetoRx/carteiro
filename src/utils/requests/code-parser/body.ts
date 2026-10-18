import { decodeShellString, decodeString, literalFromExpression, scanExpression } from "./expressions";

export function parseBodyExpression(expr: string): string {
  const trimmed = expr.trim();
  if (!trimmed) return "";

  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    const decoded = decodeString(trimmed);
    try {
      const parsed = JSON.parse(decoded);
      if (typeof parsed === "object" && parsed !== null) {
        return JSON.stringify(parsed, null, 2);
      }
    } catch { }
    return decoded;
  }

  try {
    const parsed = JSON.parse(trimmed);
    if (typeof parsed === "object" && parsed !== null) {
      return JSON.stringify(parsed, null, 2);
    }
    if (typeof parsed === "string") return parsed;
  } catch { }

  try {
    const pythonFixed = trimmed
      .replace(/\bTrue\b/g, "true")
      .replace(/\bFalse\b/g, "false")
      .replace(/\bNone\b/g, "null");
    const evaluated = new Function(`"use strict"; return (${pythonFixed});`)();
    if (typeof evaluated === "string") {
      try {
        const parsed = JSON.parse(evaluated);
        if (typeof parsed === "object" && parsed !== null) {
          return JSON.stringify(parsed, null, 2);
        }
      } catch { }
      return evaluated;
    }
    if (typeof evaluated === "object" && evaluated !== null) {
      return JSON.stringify(evaluated, null, 2);
    }
  } catch { }

  return trimmed;
}

export function extractBody(source: string) {
  // 1. Shell body (-d, --data, --data-raw, --data-binary, --raw, --body-data)
  const shellBody =
    /(?:--data(?:-raw|-binary)?|--raw|--body-data|(?:^|\s)-d)(?:=|\s+)("(?:\\.|[^"\\])*"|'(?:[^']|'\\'')*'|\S+)/i.exec(
      source,
    );
  if (shellBody) {
    return parseBodyExpression(decodeShellString(shellBody[1]));
  }

  // 2. Raw HTTP request body
  const rawRequest = /^\s*[!#$%&'*+.^_`|~0-9A-Za-z-]+\s+\S+\s+HTTP\/\d\.\d\r?\n([\s\S]*)$/im.exec(source)?.[1];
  if (rawRequest) {
    const lines = rawRequest.split(/\r?\n/);
    let readingHeaders = true;
    const bodyLines: string[] = [];
    for (const line of lines) {
      const isHeader = /^\s*[!#$%&'*+.^_`|~0-9A-Za-z-]+\s*:\s*.*$/.test(line);
      if (readingHeaders && isHeader) continue;
      readingHeaders = false;
      if (line.trim()) bodyLines.push(line);
    }
    const body = bodyLines.join("\n").trim();
    if (body) return parseBodyExpression(body);
  }

  // 3. PHP CURLOPT_POSTFIELDS with http_build_query
  const buildQueryMatch = /http_build_query\s*\(\s*(\[[\s\S]*?\]|array\s*\([\s\S]*?\))\s*\)/i.exec(source);
  if (buildQueryMatch) {
    const arrayContent = buildQueryMatch[1];
    const pairs: Array<[string, string]> = [];
    for (const match of arrayContent.matchAll(/['"]([^'"]+)['"]\s*=>\s*['"]([^'"]+)['"]/g)) {
      pairs.push([match[1], match[2]]);
    }
    if (pairs.length > 0) {
      return new URLSearchParams(pairs).toString();
    }
  }

  // 4. Axios: axios.post / axios.put / axios.patch(url, data, config)
  const axiosCall = /axios\.(?:post|put|patch)\s*\([^,]+,\s*/i.exec(source);
  if (axiosCall) {
    const start = axiosCall.index + axiosCall[0].length;
    const expr = scanExpression(source, start);
    const body = parseBodyExpression(expr);
    if (body) return body;
  }

  // 5. Python requests: requests.post/put/patch(..., json=payload) or (..., data=payload)
  const requestsJson = /(?:requests\.\w+\s*\([\s\S]*?[,\s])(?:json|data)\s*=\s*([A-Za-z0-9_$]+|\{[\s\S]*?\})/i.exec(source);
  if (requestsJson) {
    const identifier = requestsJson[1].trim();
    if (identifier.startsWith("{")) {
      return parseBodyExpression(identifier);
    }
    const varDecl = new RegExp(`(?:^|\\n)\\s*${identifier}\\s*=\\s*`, "m").exec(source);
    if (varDecl) {
      const start = varDecl.index + varDecl[0].length;
      const expr = scanExpression(source, start);
      const body = parseBodyExpression(expr);
      if (body) return body;
    }
  }

  // 6. Fetch / object option `body:`
  const fetchBody = /(?:^|[{,\s])body\s*:\s*/i.exec(source);
  if (fetchBody) {
    let start = fetchBody.index + fetchBody[0].length;
    while (/\s/.test(source[start] || "")) start++;
    const after = source.slice(start);
    if (!/^\s*=>/.test(after)) {
      const stringifyMatch = /^JSON\.stringify\s*\(/i.exec(after);
      if (stringifyMatch) {
        const innerStart = start + stringifyMatch[0].length;
        const innerExpr = scanExpression(source, innerStart);
        const body = parseBodyExpression(innerExpr);
        if (body && !/^(?:null|nil|None|\$?null)$/i.test(body)) return body;
      }
      const expr = scanExpression(source, start);
      const body = parseBodyExpression(expr);
      if (body && !/^(?:null|nil|None|\$?null)$/i.test(body)) return body;
    }
  }

  // 7. General body patterns
  const patterns = [
    /CURLOPT_POSTFIELDS\s*=>/i,
    /CURLOPT_POSTFIELDS\s*,\s*/i,
    /(?:new\s+StringContent|RequestBody\.create|strings\.NewReader)\s*\(/i,
    /Cohttp_lwt\.Body\.of_string\s+/i,
    /request\.HTTPBody\s*=\s*/i,
    /(?:setBody|set_body|ofString|\.body)\s*\(/i,
    /(?:req\.write|\.send)\s*\(/i,
    /(?:request\.body|Body)\s*=\s*/i,
    /\.run_request\s*\(\s*["'][!#$%&'*+.^_`|~0-9A-Za-z-]+["']\s*,\s*["'][^"']+["']\s*,\s*/i,
    /:body\s+/i,
  ];

  for (const pattern of patterns) {
    const match = pattern.exec(source);
    if (!match) continue;
    let start = match.index + match[0].length;
    while (/\s/.test(source[start] || "")) start++;
    if (source[start] === "@" || source[start] === "\\") start++;
    const expression = scanExpression(source, start);
    let body = literalFromExpression(expression);
    if (/^[A-Za-z_$][\w$]*$/.test(body)) {
      const variable = new RegExp(
        `(?:(?:const|let|var)\\s+)?${body}\\s*=\\s*`,
      ).exec(source);
      if (variable) {
        body = literalFromExpression(
          scanExpression(source, variable.index + variable[0].length),
        );
      } else continue;
    }
    if (!body || /^(?:null|nil|None|\$?null)$/i.test(body)) continue;
    return parseBodyExpression(body);
  }

  return "";
}
