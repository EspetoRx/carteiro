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
  const end = source.slice(index).search(/[,\r\n)]/);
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
  const patterns = [
    /(?:--request(?:=|\s+)|(?:^|\s)-X\s+)([!#$%&'*+.^_`|~0-9A-Za-z-]+)/i,
    /(?:--method=|:\s*method\s*[:=]\s*|method\s*[:=]\s*)["']?([!#$%&'*+.^_`|~0-9A-Za-z-]+)/i,
    /:method\s+:?([!#$%&'*+.^_`|~0-9A-Za-z-]+)/i,
    /^\s*([!#$%&'*+.^_`|~0-9A-Za-z-]+)\s+\S+\s+HTTP\/\d/i,
    /^\s*http\s+([!#$%&'*+.^_`|~0-9A-Za-z-]+)\s+['"]?https?:/im,
    /(?:--request(?:=|\s+)|(?:^|\s)-X\s+)(GET|POST|PUT|PATCH|DELETE)\b/i,
    /(?:--method=|:\s*method\s*[:=]\s*|method\s*[:=]\s*)["']?(GET|POST|PUT|PATCH|DELETE)\b/i,
    /:method\s+:?(GET|POST|PUT|PATCH|DELETE)\b/i,
    /HttpMethod\.(Get|Post|Put|Patch|Delete)\b/i,
    /METH_(GET|POST|PUT|PATCH|DELETE)\b/i,
    /CURLOPT_CUSTOMREQUEST\s*[,=]>?\s*["'](GET|POST|PUT|PATCH|DELETE)["']/i,
    /(?:\.open|\.request|\.run_request|\.method|VERB|Dsl\.request|new\s+Request|new\s+HttpRequestMessage|new\s+HttpRequest|Client\.Request)\s*\(\s*["'](GET|POST|PUT|PATCH|DELETE)["']/i,
    /(?:->request|unirest|http\\Client\\Request)\s*\(\s*['"]?(GET|POST|PUT|PATCH|DELETE)\b/i,
    /reqwest::Method::(GET|POST|PUT|PATCH|DELETE)\b/i,
    /http\.NewRequest\s*\(\s*["'](GET|POST|PUT|PATCH|DELETE)["']/i,
    /Net::HTTP::(Get|Post|Put|Patch|Delete)\b/i,
    /HttpRequest::METH_(GET|POST|PUT|PATCH|DELETE)\b/i,
    /Unirest\.(get|post|put|patch|delete)\s*\(/i,
    /http\s+(GET|POST|PUT|PATCH|DELETE)\s+['"]?https?:/im,
    /HTTP::Client\.exec\s*\(\s*["'](GET|POST|PUT|PATCH|DELETE)["']/i,
    /request\.HTTPMethod\s*=\s*@?["'](GET|POST|PUT|PATCH|DELETE)["']/i,
    /Client\.call[\s\S]{0,160}?\s`(GET|POST|PUT|PATCH|DELETE)\b/i,
    /HttpRequestMessage\(\s*HttpMethod\.(Get|Post|Put|Patch|Delete)/i,
    /^\s*(GET|POST|PUT|PATCH|DELETE)\s+\S+\s+HTTP\/\d/i,
    /^\s*http\s+(GET|POST|PUT|PATCH|DELETE)\s+['"]?https?:/im,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(source);
    if (match) {
      const method = (match[1].startsWith("get") ||
      match[1].startsWith("post") ||
      match[1].startsWith("put") ||
      match[1].startsWith("patch") ||
      match[1].startsWith("delete")
        ? match[1].replace(/^(get|post|put|patch|delete)$/i, "$1")
        : match[1]
      ).toUpperCase();
      return method as HttpMethod;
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
  return [...headers.entries()];
}

function extractBody(source: string) {
  const shellBody =
    /(?:--data(?:-raw|-binary)?|--raw|--body-data)(?:=|\s+)("(?:\\.|[^"\\])*"|'(?:[^']|'\\'')*')/i.exec(
      source,
    );
  if (shellBody) return decodeShellString(shellBody[1]);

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
    if (body) return body;
  }

  const patterns = [
    /--data(?:-raw|-binary)?(?:=|\s+)/i,
    /--raw(?:=|\s+)/i,
    /CURLOPT_POSTFIELDS\s*=>/i,
    /CURLOPT_POSTFIELDS\s*,\s*/i,
    /(?:new\s+StringContent|RequestBody\.create|strings\.NewReader)\s*\(/i,
    /Cohttp_lwt\.Body\.of_string\s+/i,
    /request\.HTTPBody\s*=\s*/i,
    /["']?\b(?:body|data)\b["']?\s*(?:=>|[:=])\s*/i,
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
    if (
      /setBody|set_body|ofString|StringContent|RequestBody\.create|NewReader|Cohttp_lwt\.Body\.of_string|toRequestBody|\.body/i.test(
        match[0],
      ) ||
      /req\.write|\.send|run_request|HTTPBody/i.test(match[0])
    ) {
      while (/\s/.test(source[start] || "")) start++;
      if (source[start] === "@" || source[start] === "\\") start++;
    }
    if (/request\.HTTPBody/i.test(match[0]) && source[start] === "[") {
      start++;
      while (/\s/.test(source[start] || "")) start++;
      if (source[start] === "@") start++;
    }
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
    return body;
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
    [/http\.NewRequest|package main[\s\S]*net\/http/, "Go · net/http"],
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
