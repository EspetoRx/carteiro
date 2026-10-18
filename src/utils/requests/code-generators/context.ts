import type { CodeRequest } from "../../../types/requests/codeGeneration";
import { jsonBodyExpression, phpQuote, requestDetails } from "./request";

export function createSnippetContext(request: CodeRequest, resolveFn?: (v: string) => string) {
  const { method, url, headers, body } = requestDetails(request, resolveFn);
  const headersJson = JSON.stringify(headers, null, 2);
  const bodyJson = jsonBodyExpression(body);
  const headerLines = Object.entries(headers);
  const jsHeaders = JSON.stringify(headers, null, 2);
  const jsBody = bodyJson;
  const pythonHeaders = JSON.stringify(headers, null, 4);
  const pythonBody = body ? JSON.stringify(body) : "None";
  const javaHeaders = headerLines
    .map(([key, value]) => `        .addHeader(${JSON.stringify(key)}, ${JSON.stringify(value)})`)
    .join("\n");
  const csharpHeaders = headerLines
    .map(([key, value]) => `request.Headers.TryAddWithoutValidation(${JSON.stringify(key)}, ${JSON.stringify(value)});`)
    .join("\n");
  const phpHeaders = `[${headerLines.map(([key, value]) => `${phpQuote(key)} => ${phpQuote(value)}`).join(", ")}]`;
  return {
    method,
    url,
    headers,
    body,
    headersJson,
    bodyJson,
    headerLines,
    jsHeaders,
    jsBody,
    pythonHeaders,
    pythonBody,
    javaHeaders,
    csharpHeaders,
    phpHeaders,
  };
}
export type SnippetContext = ReturnType<typeof createSnippetContext>;
