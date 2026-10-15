import type { HttpMethod, ParamItem } from "../types/http";

export interface ParsedRequestCode {
  language: string;
  request: {
    method: HttpMethod;
    url: string;
    reqBody: string;
    headerParams: ParamItem[];
    queryParams: ParamItem[];
  };
}

function decodeString(value: string) {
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

function decodeShellString(value: string) {
  if (value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replace(/'\\''/g, "'");
  }
  return decodeString(value);
}

function tokenizeShellLine(line: string) {
  const tokens: string[] = [];
  let token = "";
  let quote = "";
  for (let index = 0; index < line.length; index++) {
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

function scanExpression(source: string, start: number) {
  let index = start;
  while (/\s/.test(source[index] || "")) index++;
  const opening = source[index];
  if (opening === '"' || opening === "'") {
    const quote = opening;
    let escaped = false;
    for (let cursor = index + 1; cursor < source.length; cursor++) {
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
    for (let cursor = index + 1; cursor < source.length; cursor++) {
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
    for (let cursor = index + 1; cursor < source.length; cursor++) {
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

function literalFromExpression(expression: string) {
  const value = expression.trim();
  if (!value) return "";
  if (value.startsWith('"') || value.startsWith("'")) return decodeString(value);
  return value;
}

function extractUrl(source: string) {
  const keyedUrl =
    /(?:--url(?:=|\s+)|\burl\s*[:=]\s*|\.url\s*\(\s*|URI\.create\s*\(\s*|URI\.parse\s*\(\s*|URL\s*\(\s*|URLWithString\s*:\s*@?|URL\s*\(\s*string\s*:\s*|new\s+URL\s*\(\s*)["'](https?:\/\/[^"']+)["']/i.exec(
      source,
    );
  if (keyedUrl) return decodeString(`"${keyedUrl[1]}"`);

  const requestLine = /^\s*[!#$%&'*+.^_`|~0-9A-Za-z-]+\s+(https?:\/\/\S+)/im.exec(source);
  if (requestLine) return requestLine[1].replace(/[),;]+$/, "");

  const literalUrl = /https?:\\?\/\\?\/[^\s"'`<>),;]+/i.exec(source);
  if (!literalUrl) return null;
  return literalUrl[0]
    .replace(/\\\//g, "/")
    .replace(/\\u0026/g, "&")
    .replace(/[),;]+$/, "");
}

function extractMethod(source: string): HttpMethod {
  if (/(?:^|\s)(?:-I|--head)\b/.test(source)) return "HEAD";
  if (/CURLOPT_NOBODY\s*[,=]>?\s*(?:true|1)\b/i.test(source)) return "HEAD";
  if (/CURLOPT_POST\s*[,=]>?\s*(?:true|1)\b/i.test(source)) return "POST";
  if (/CURLOPT_HTTPGET\s*[,=]>?\s*(?:true|1)\b/i.test(source)) return "GET";

  const directCall =
    /(?:requests|axios|client|\$http|http)\.(get|post|put|patch|delete|head|options)\s*\(/i.exec(
      source,
    );
  if (directCall) {
    return directCall[1].toUpperCase() as HttpMethod;
  }

  const patterns = [
    /(?:--request(?:=|\s+)|(?:^|\s)-X\s+)([!#$%&'*+.^_`|~0-9A-Za-z-]+)/i,
    /(?:--method=|:\s*method\s*[:=]\s*|method\s*[:=]\s*)["']?([A-Za-z-]+)["']?/i,
    /:method\s+:?([A-Za-z-]+)/i,
    /^\s*([A-Za-z-]+)\s+\S+\s+HTTP\/\d/i,
    /^\s*http\s+([A-Za-z-]+)\s+['"]?https?:/im,
    /HttpMethod\.(Get|Post|Put|Patch|Delete|Head|Options)\b/i,
    /METH_(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/i,
    /CURLOPT_CUSTOMREQUEST\s*[,=]>?\s*["']([A-Za-z-]+)["']/i,
    /(?:\.open|\.request|\.run_request|\.method|VERB|Dsl\.request|new\s+Request|new\s+HttpRequestMessage|new\s+HttpRequest|Client\.Request)\s*\(\s*["']([A-Za-z-]+)["']/i,
    /(?:->request|unirest|http\\Client\\Request)\s*\(\s*['"]?([A-Za-z-]+)\b/i,
    /reqwest::Method::([A-Za-z-]+)\b/i,
    /http\.NewRequest\s*\(\s*["']([A-Za-z-]+)["']/i,
    /Net::HTTP::([A-Za-z-]+)\b/i,
    /HttpRequest::METH_(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/i,
    /Unirest\.(get|post|put|patch|delete|head|options)\s*\(/i,
    /HTTP::Client\.exec\s*\(\s*["']([A-Za-z-]+)["']/i,
    /request\.HTTPMethod\s*=\s*@?["']([A-Za-z-]+)["']/i,
    /Client\.call[\s\S]{0,160}?\s`([A-Za-z-]+)\b/i,
    /HttpRequestMessage\(\s*HttpMethod\.(Get|Post|Put|Patch|Delete|Head|Options)/i,
  ];

  for (const pattern of patterns) {
    const match = pattern.exec(source);
    if (match) {
      const clean = match[1].replace(/^["']+|["']+$/g, "").toUpperCase();
      return clean as HttpMethod;
    }
  }
  return "GET";
}

function extractHeaders(source: string) {
  const headers = new Map<string, string>();
  const add = (key: string, value: string) => {
    const normalizedKey = decodeString(key).trim();
    if (normalizedKey) headers.set(normalizedKey, decodeString(value).trim());
  };

  const rawRequest = /^\s*[!#$%&'*+.^_`|~0-9A-Za-z-]+\s+\S+\s+HTTP\/\d\.\d\r?\n([\s\S]*)$/im.exec(source)?.[1];
  if (rawRequest) {
    const rawLines = rawRequest.split(/\r?\n/);
    const rawBodyLines: string[] = [];
    let readingHeaders = true;
    for (const line of rawLines) {
      const header = /^\s*([!#$%&'*+.^_`|~0-9A-Za-z-]+)\s*:\s*(.*?)\s*$/.exec(line);
      if (readingHeaders && header) {
        if (
          !["host", "content-length", "connection", "user-agent", "accept-encoding"].includes(
            header[1].toLowerCase(),
          )
        ) {
          add(header[1], header[2]);
        }
      } else if (!header) {
        readingHeaders = false;
        if (line.trim()) rawBodyLines.push(line);
      }
    }
  }

  for (const header of source.matchAll(/(?:--header|-H)(?:=|\s+)("(?:\\.|[^"\\])*"|'(?:[^']|'\\'')*')/gi)) {
    const value = decodeShellString(header[1]);
    const colon = value.indexOf(":");
    if (colon > 0) add(value.slice(0, colon), value.slice(colon + 1));
  }

  const lines = source.split(/\r?\n/);
  for (const line of lines) {
    const apiCall =
      /(?:\.addHeader|\.add_header|\.header|\.setHeader|\.setRequestHeader|\.setValue|TryAddWithoutValidation|Header\.Set|setRequestHeader|curl_slist_append)\s*\(\s*(?:headers\s*,\s*)?@?["']([^"']+)["']\s*,\s*@?("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')\s*\)/gi;
    for (const match of line.matchAll(apiCall)) add(match[1], match[2]);

    const assignment =
      /(?:request|connection\.headers|headers)\s*\[\s*["']([^"']+)["']\s*\]\s*=\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/gi;
    for (const match of line.matchAll(assignment)) add(match[1], match[2]);

    const swiftHeader =
      /setValue\s*:\s*@("(?:\\.|[^"\\])*")\s+forHTTPHeaderField\s*:\s*@("(?:\\.|[^"\\])*")/g;
    for (const match of line.matchAll(swiftHeader)) add(match[2], match[1]);

    const rustHeader =
      /HeaderName::from_bytes\s*\(\s*("(?:\\.|[^"\\])*")\.as_bytes\(\)\s*\)\s*\?.*?HeaderValue::from_str\s*\(\s*("(?:\\.|[^"\\])*")/g;
    for (const match of line.matchAll(rustHeader)) add(match[1], match[2]);

  }

  for (const blockMatch of source.matchAll(/["']?(?:headers|:headers)["']?\s*(?:[:=]|=>)?\s*(?:HTTP::Headers)?\s*[\[{]/gi)) {
    const start = source.indexOf(blockMatch[0]) + blockMatch[0].length - 1;
    const block = scanExpression(source, start);
    const pairPattern =
      /["']([^"']+)["']\s*(?:=>|:|=)\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g;
    for (const match of block.matchAll(pairPattern)) {
      if (!["method", "url", "headers", "data", "body", "contentType"].includes(match[1])) {
        add(match[1], match[2]);
      }
    }
  }

  for (const match of source.matchAll(/setHeaders\s*\(\s*(\[[\s\S]*?\])/gi)) {
    const pairPattern =
      /["']([^"']+)["']\s*(?:=>|:|=)\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g;
    for (const pair of match[1].matchAll(pairPattern)) add(pair[1], pair[2]);
  }

  const ocamlHeaders = /Header\.of_list\s*\[([\s\S]*?)\]/i.exec(source)?.[1];
  if (ocamlHeaders) {
    for (const match of ocamlHeaders.matchAll(/\(\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')\s*,\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')\s*\)/g)) {
      add(match[1], match[2]);
    }
  }

  for (const match of source.matchAll(/setValue\s*\(\s*("(?:\\.|[^"\\])*")\s*,?\s*forHTTPHeaderField\s*:\s*("(?:\\.|[^"\\])*")/g)) {
    add(match[2], match[1]);
  }

  const clojureHeaders = /:headers\s*\{([\s\S]*?)\}/i.exec(source)?.[1];
  if (clojureHeaders) {
    for (const match of clojureHeaders.matchAll(/:([A-Za-z0-9-]+)\s+("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g)) {
      add(match[1], match[2]);
    }
  }

  const rHeaders = /add_headers\s*\(\s*\.headers\s*=\s*c\s*\(([\s\S]*?)\)\s*\)/i.exec(source)?.[1];
  if (rHeaders) {
    for (const match of rHeaders.matchAll(/["']([^"']+)["']\s*=\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g)) {
      add(match[1], match[2]);
    }
  }

  const powershellHeaders = /(?:\$headers|headers)\s*=\s*@\{([\s\S]*?)\}/i.exec(source)?.[1];
  if (powershellHeaders) {
    for (const match of powershellHeaders.matchAll(/([^\s=]+)\s*=\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g)) {
      add(match[1], match[2]);
    }
  }

  for (const blockMatch of source.matchAll(/CURLOPT_HTTPHEADER\s*=>\s*\[([\s\S]*?)\]/gi)) {
    for (const match of blockMatch[1].matchAll(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g)) {
      const header = decodeString(match[1]);
      const colon = header.indexOf(":");
      if (colon > 0) add(header.slice(0, colon), header.slice(colon + 1));
    }
  }

  if (/CURLOPT_HTTPHEADER/.test(source)) {
    for (const match of source.matchAll(/curl_slist_append\s*\(\s*headers\s*,\s*("(?:\\.|[^"\\])*")\s*\)/g)) {
      const header = decodeString(match[1]);
      const colon = header.indexOf(":");
      if (colon > 0) add(header.slice(0, colon), header.slice(colon + 1));
    }
  }

  const httpieLine = /^\s*http\s+[!#$%&'*+.^_`|~0-9A-Za-z-]+\s+\S+([\s\S]*)$/im.exec(source)?.[1];
  if (httpieLine) {
    for (const token of tokenizeShellLine(httpieLine)) {
      const colon = token.indexOf(":");
      if (colon > 0 && /^[A-Za-z][\w-]*$/.test(token.slice(0, colon))) {
        add(token.slice(0, colon), token.slice(colon + 1));
      }
    }
  }
  // Automatic content-type inference if not provided
  const hasContentType = [...headers.keys()].some(
    (k) => k.toLowerCase() === "content-type",
  );
  if (!hasContentType) {
    if (/http_build_query\s*\(/i.test(source)) {
      add("Content-Type", "application/x-www-form-urlencoded");
    } else if (/(?:requests\.\w+\s*\([\s\S]*?[,\s])json\s*=/i.test(source)) {
      add("Content-Type", "application/json");
    }
  }

  return [...headers.entries()];
}

function parseBodyExpression(expr: string): string {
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
    } catch {}
    return decoded;
  }

  try {
    const parsed = JSON.parse(trimmed);
    if (typeof parsed === "object" && parsed !== null) {
      return JSON.stringify(parsed, null, 2);
    }
    if (typeof parsed === "string") return parsed;
  } catch {}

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
      } catch {}
      return evaluated;
    }
    if (typeof evaluated === "object" && evaluated !== null) {
      return JSON.stringify(evaluated, null, 2);
    }
  } catch {}

  return trimmed;
}

function extractBody(source: string) {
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

function detectLanguage(source: string) {
  const checks: Array<[RegExp, string]> = [
    [/curl\s+(?:--|-[A-Za-z])/, "Shell · cURL"],
    [/^\s*http\s+[!#$%&'*+.^_`|~0-9A-Za-z-]+\s/im, "Shell · HTTPie"],
    [/wget\s+--method=/i, "Shell · wget"],
    [/CURLOPT_POSTFIELDS|curl_init\(/, "PHP · cURL"],
    [/CURLOPT_CUSTOMREQUEST|curl_easy_setopt/i, "C · libcurl"],
    [/clj-http\.client|http\/request/i, "Clojure · clj-http"],
    [/HTTP::Client\.exec|require ["']http\/client/i, "Crystal · HTTP::Client"],
    [/HttpRequestMessage|HttpClient/, "C# · HttpClient"],
    [/http\.NewRequest|http\.Head|http\.Get|http\.Post|package main[\s\S]*net\/http/, "Go · net/http"],
    [/HTTP\/1\.[01]/, "HTTP · Raw request"],
    [/org\.asynchttpclient|asyncHttpClient/, "Java · AsyncHttpClient"],
    [/java\.net\.http\.HttpClient|BodyPublishers/, "Java · HttpClient"],
    [/val\s+client\s*=\s*OkHttpClient|import okhttp3\.MediaType\.Companion/, "Kotlin · OkHttp"],
    [/okhttp3|OkHttpClient/, "Java/Kotlin · OkHttp"],
    [/kong\.unirest|Unirest\./, "Java · Unirest"],
    [/unirest\s*\(/, "Node.js · Unirest"],
    [/XMLHttpRequest|\.open\(["'][!#$%&'*+.^_`|~0-9A-Za-z-]+/i, "JavaScript · XHR"],
    [/require\(["']axios/, "Node.js · Axios"],
    [/from ["']axios|axios\(/, "JavaScript · Axios"],
    [/jQuery|\$\.ajax\(/, "JavaScript · jQuery"],
    [/require\(["']request["']\)/, "Node.js · request"],
    [/require\(["']node:(?:http|https)["']\)|require\(new URL\(/, "Node.js · Native"],
    [/NSURLSession|NSMutableURLRequest/, "Objective-C · NSURLSession"],
    [/Cohttp|Lwt_main/, "OCaml · Cohttp"],
    [/GuzzleHttp\\\\Client|GuzzleHttp\\Client/, "PHP · Guzzle"],
    [/new HttpRequest\(/, "PHP · HTTP v1"],
    [/new http\\\\Client\\\\Request|new http\\Client\\Request/, "PHP · HTTP v2"],
    [/Invoke-WebRequest/, "PowerShell · Invoke-WebRequest"],
    [/Invoke-RestMethod/, "PowerShell · Invoke-RestMethod"],
    [/urllib\.request/, "Python 3 · urllib"],
    [/import requests/, "Python · Requests"],
    [/library\(httr\)|VERB\(/, "R · httr"],
    [/Net::HTTP|require ["']net\/http/, "Ruby · Net::HTTP"],
    [/Faraday\.new|require ["']faraday/, "Ruby · Faraday"],
    [/reqwest::|reqwest::Client/, "Rust · reqwest"],
    [/URLSession\.shared|URLRequest\(url:/, "Swift · URLSession"],
    [/from ["']node-fetch|require\(["']node-fetch/, "Node.js · Fetch"],
    [/fetch\(/, "JavaScript · Fetch"],
  ];
  return checks.find(([pattern]) => pattern.test(source))?.[1] ?? "Unknown code";
}

export function parseRequestCode(source: string): ParsedRequestCode {
  const code = source.trim();
  if (!code) throw new Error("Paste a request snippet first.");

  const url = extractUrl(code);
  if (!url) throw new Error("Could not find a literal HTTP or HTTPS URL.");

  const headerParams = extractHeaders(code).map(([key, value], index) => ({
    id: `pasted-header-${index}`,
    key,
    value,
    enabled: true,
    show: true,
    isApiKey: false,
  }));

  return {
    language: detectLanguage(code),
    request: {
      method: extractMethod(code),
      url,
      reqBody: extractBody(code),
      headerParams,
      queryParams: [],
    },
  };
}
