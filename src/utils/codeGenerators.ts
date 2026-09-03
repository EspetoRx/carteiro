import type { Tab } from "../types/tab";

export type CodeLanguage = "curl" | "fetch" | "axios" | "python";

/**
 * Aplica a resolução de variáveis caso a função resolver seja fornecida
 */
function resolve(text: string, resolveFn?: (v: string) => string): string {
  if (!text) return text;
  return resolveFn ? resolveFn(text) : text;
}

export function getEffectiveHeaders(
  tab: Tab,
  resolveFn?: (v: string) => string,
): Record<string, string> {
  const headers: Record<string, string> = {};

  // Headers customizados habilitados
  tab.headerParams.forEach((h) => {
    if (h.enabled && h.key.trim()) {
      const key = resolve(h.key.trim(), resolveFn);
      const val = resolve(h.value, resolveFn);
      headers[key] = val;
    }
  });

  // Headers de Autenticação
  if (tab.auth?.type === "bearer" && tab.auth.bearerToken) {
    const token = resolve(tab.auth.bearerToken, resolveFn);
    headers["Authorization"] = `Bearer ${token}`;
  } else if (tab.auth?.type === "jwtBearer" && tab.auth.jwtToken) {
    const token = resolve(tab.auth.jwtToken, resolveFn);
    headers["Authorization"] = `Bearer ${token}`;
  } else if (
    tab.auth?.type === "basic" &&
    (tab.auth.basicUsername || tab.auth.basicPassword)
  ) {
    const user = resolve(tab.auth.basicUsername || "", resolveFn);
    const pass = resolve(tab.auth.basicPassword || "", resolveFn);
    const credentials = btoa(`${user}:${pass}`);
    headers["Authorization"] = `Basic ${credentials}`;
  } else if (
    tab.auth?.type === "apiKey" &&
    tab.auth.apiKeyAddTo === "header" &&
    tab.auth.apiKeyKey
  ) {
    const key = resolve(tab.auth.apiKeyKey, resolveFn);
    const val = resolve(tab.auth.apiKeyValue || "", resolveFn);
    headers[key] = val;
  }

  return headers;
}

export function generateCurl(
  tab: Tab,
  resolveFn?: (v: string) => string,
): string {
  const method = tab.method;
  const url = resolve(tab.url || "https://api.example.com", resolveFn);
  const headers = getEffectiveHeaders(tab, resolveFn);
  const body = resolve(tab.reqBody || "", resolveFn);

  let curl = `curl --request ${method} \\\n  --url '${url}'`;

  Object.entries(headers).forEach(([key, value]) => {
    curl += ` \\\n  --header '${key}: ${value}'`;
  });

  if (["POST", "PUT", "PATCH"].includes(method) && body) {
    const formattedBody = body.replace(/'/g, "'\\''");
    curl += ` \\\n  --data '${formattedBody}'`;
  }

  return curl;
}

export function generateFetch(
  tab: Tab,
  resolveFn?: (v: string) => string,
): string {
  const method = tab.method;
  const url = resolve(tab.url || "https://api.example.com", resolveFn);
  const headers = getEffectiveHeaders(tab, resolveFn);
  const body = resolve(tab.reqBody || "", resolveFn);

  let code = `fetch("${url}", {\n`;
  code += `  method: "${method}",\n`;

  if (Object.keys(headers).length > 0) {
    code += `  headers: {\n`;
    Object.entries(headers).forEach(([k, v]) => {
      code += `    "${k}": "${v}",\n`;
    });
    code += `  },\n`;
  }

  if (["POST", "PUT", "PATCH"].includes(method) && body) {
    code += `  body: JSON.stringify(${body.trim()})\n`;
  }

  code += `})\n`;
  code += `.then(response => response.json())\n`;
  code += `.then(data => console.log(data))\n`;
  code += `.catch(error => console.error('Erro:', error));`;

  return code;
}

export function generateAxios(
  tab: Tab,
  resolveFn?: (v: string) => string,
): string {
  const method = tab.method.toLowerCase();
  const url = resolve(tab.url || "https://api.example.com", resolveFn);
  const headers = getEffectiveHeaders(tab, resolveFn);
  const body = resolve(tab.reqBody || "", resolveFn);

  let code = `import axios from 'axios';\n\n`;
  code += `const config = {\n`;
  code += `  method: '${method}',\n`;
  code += `  url: '${url}',\n`;

  if (Object.keys(headers).length > 0) {
    code += `  headers: {\n`;
    Object.entries(headers).forEach(([k, v]) => {
      code += `    '${k}': '${v}',\n`;
    });
    code += `  },\n`;
  }

  if (["post", "put", "patch"].includes(method) && body) {
    code += `  data: ${body.trim()}\n`;
  }

  code += `};\n\n`;
  code += `axios(config)\n`;
  code += `.then(response => console.log(response.data))\n`;
  code += `.catch(error => console.error(error));`;

  return code;
}

export function generatePython(
  tab: Tab,
  resolveFn?: (v: string) => string,
): string {
  const method = tab.method.toLowerCase();
  const url = resolve(tab.url || "https://api.example.com", resolveFn);
  const headers = getEffectiveHeaders(tab, resolveFn);
  const body = resolve(tab.reqBody || "", resolveFn);

  let code = `import requests\n\n`;
  code += `url = "${url}"\n\n`;

  if (Object.keys(headers).length > 0) {
    code += `headers = {\n`;
    Object.entries(headers).forEach(([k, v]) => {
      code += `    "${k}": "${v}",\n`;
    });
    code += `}\n\n`;
  } else {
    code += `headers = {}\n\n`;
  }

  if (["post", "put", "patch"].includes(method) && body) {
    code += `payload = ${body.trim()}\n\n`;
    code += `response = requests.${method}(url, headers=headers, json=payload)\n\n`;
  } else {
    code += `response = requests.${method}(url, headers=headers)\n\n`;
  }

  code += `print(response.status_code)\n`;
  code += `print(response.json())`;

  return code;
}

export function generateCodeSnippet(
  tab: Tab,
  lang: CodeLanguage,
  resolveFn?: (v: string) => string,
): string {
  switch (lang) {
    case "curl":
      return generateCurl(tab, resolveFn);
    case "fetch":
      return generateFetch(tab, resolveFn);
    case "axios":
      return generateAxios(tab, resolveFn);
    case "python":
      return generatePython(tab, resolveFn);
    default:
      return generateCurl(tab, resolveFn);
  }
}
