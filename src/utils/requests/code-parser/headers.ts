import { decodeShellString, decodeString, scanExpression, tokenizeShellLine } from "./expressions";

export function extractHeaders(source: string) {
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
