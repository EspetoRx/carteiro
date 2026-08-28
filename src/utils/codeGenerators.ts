import type { Tab } from "../types/tab";

export type CodeLanguage = "curl" | "fetch" | "axios" | "python";

export function getEffectiveHeaders(tab: Tab): Record<string, string> {
  const headers: Record<string, string> = {};

  // Headers customizados habilitados
  tab.headerParams.forEach((h) => {
    if (h.enabled && h.key.trim()) {
      headers[h.key.trim()] = h.value;
    }
  });

  // Headers de Autenticação
  if (tab.auth?.type === "bearer" && tab.auth.bearerToken) {
    headers["Authorization"] = `Bearer ${tab.auth.bearerToken}`;
  } else if (
    tab.auth?.type === "basic" &&
    (tab.auth.basicUsername || tab.auth.basicPassword)
  ) {
    const credentials = btoa(
      `${tab.auth.basicUsername}:${tab.auth.basicPassword}`,
    );
    headers["Authorization"] = `Basic ${credentials}`;
  } else if (
    tab.auth?.type === "apiKey" &&
    tab.auth.apiKeyAddTo === "header" &&
    tab.auth.apiKeyKey
  ) {
    headers[tab.auth.apiKeyKey] = tab.auth.apiKeyValue || "";
  }

  return headers;
}

export function generateCurl(tab: Tab): string {
  const method = tab.method;
  const url = tab.url || "https://api.example.com";
  const headers = getEffectiveHeaders(tab);

  let curl = `curl --request ${method} \\\n  --url '${url}'`;

  Object.entries(headers).forEach(([key, value]) => {
    curl += ` \\\n  --header '${key}: ${value}'`;
  });

  if (["POST", "PUT", "PATCH"].includes(method) && tab.reqBody) {
    const formattedBody = tab.reqBody.replace(/'/g, "'\\''");
    curl += ` \\\n  --data '${formattedBody}'`;
  }

  return curl;
}

export function generateFetch(tab: Tab): string {
  const method = tab.method;
  const url = tab.url || "https://api.example.com";
  const headers = getEffectiveHeaders(tab);

  let code = `fetch("${url}", {\n`;
  code += `  method: "${method}",\n`;

  if (Object.keys(headers).length > 0) {
    code += `  headers: {\n`;
    Object.entries(headers).forEach(([k, v]) => {
      code += `    "${k}": "${v}",\n`;
    });
    code += `  },\n`;
  }

  if (["POST", "PUT", "PATCH"].includes(method) && tab.reqBody) {
    code += `  body: JSON.stringify(${tab.reqBody.trim()})\n`;
  }

  code += `})\n`;
  code += `.then(response => response.json())\n`;
  code += `.then(data => console.log(data))\n`;
  code += `.catch(error => console.error('Erro:', error));`;

  return code;
}

export function generateAxios(tab: Tab): string {
  const method = tab.method.toLowerCase();
  const url = tab.url || "https://api.example.com";
  const headers = getEffectiveHeaders(tab);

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

  if (["post", "put", "patch"].includes(method) && tab.reqBody) {
    code += `  data: ${tab.reqBody.trim()}\n`;
  }

  code += `};\n\n`;
  code += `axios(config)\n`;
  code += `.then(response => console.log(response.data))\n`;
  code += `.catch(error => console.error(error));`;

  return code;
}

export function generatePython(tab: Tab): string {
  const method = tab.method.toLowerCase();
  const url = tab.url || "https://api.example.com";
  const headers = getEffectiveHeaders(tab);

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

  if (["post", "put", "patch"].includes(method) && tab.reqBody) {
    code += `payload = ${tab.reqBody.trim()}\n\n`;
    code += `response = requests.${method}(url, headers=headers, json=payload)\n\n`;
  } else {
    code += `response = requests.${method}(url, headers=headers)\n\n`;
  }

  code += `print(response.status_code)\n`;
  code += `print(response.json())`;

  return code;
}

export function generateCodeSnippet(tab: Tab, lang: CodeLanguage): string {
  switch (lang) {
    case "curl":
      return generateCurl(tab);
    case "fetch":
      return generateFetch(tab);
    case "axios":
      return generateAxios(tab);
    case "python":
      return generatePython(tab);
    default:
      return generateCurl(tab);
  }
}
