import type { CodeRequest } from "../../../types/requests/codeGeneration";
import {
  supportsRequestBody
} from "../../../types/requests/http";
import { getEffectiveHeaders, getRequestUrl, resolve, shellQuote } from "./request";

export function generateCurl(
  tab: CodeRequest,
  resolveFn?: (v: string) => string,
): string {
  const method = tab.method;
  const url = getRequestUrl(tab, resolveFn);
  const headers = getEffectiveHeaders(tab, resolveFn);
  const body = resolve(tab.reqBody || "", resolveFn);

  let curl = `curl --request ${method} \\\n  --url ${shellQuote(url)}`;

  Object.entries(headers).forEach(([key, value]) => {
    curl += ` \\\n  --header ${shellQuote(`${key}: ${value}`)}`;
  });

  if (supportsRequestBody(method) && body) {
    curl += ` \\\n  --data ${shellQuote(body)}`;
  }

  return curl;
}

export function generateFetch(
  tab: CodeRequest,
  resolveFn?: (v: string) => string,
): string {
  const method = tab.method;
  const url = getRequestUrl(tab, resolveFn);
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

  if (supportsRequestBody(method) && body) {
    code += `  body: JSON.stringify(${body.trim()})\n`;
  }

  code += `})\n`;
  code += `.then(response => response.json())\n`;
  code += `.then(data => console.log(data))\n`;
  code += `.catch(error => console.error('Erro:', error));`;

  return code;
}

export function generateAxios(
  tab: CodeRequest,
  resolveFn?: (v: string) => string,
): string {
  const method = tab.method.toLowerCase();
  const url = getRequestUrl(tab, resolveFn);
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

  if (supportsRequestBody(method) && body) {
    code += `  data: ${body.trim()}\n`;
  }

  code += `};\n\n`;
  code += `axios(config)\n`;
  code += `.then(response => console.log(response.data))\n`;
  code += `.catch(error => console.error(error));`;

  return code;
}

export function generatePython(
  tab: CodeRequest,
  resolveFn?: (v: string) => string,
): string {
  const method = tab.method.toLowerCase();
  const url = getRequestUrl(tab, resolveFn);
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

  if (supportsRequestBody(method) && body) {
    code += `payload = ${body.trim()}\n\n`;
    code += `response = requests.request(${JSON.stringify(method.toUpperCase())}, url, headers=headers, json=payload)\n\n`;
  } else {
    code += `response = requests.request(${JSON.stringify(method.toUpperCase())}, url, headers=headers)\n\n`;
  }

  code += `print(response.status_code)\n`;
  code += `print(response.json())`;

  return code;
}
