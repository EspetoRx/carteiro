import type { HttpResponsePayload } from "../../../types/requests/http";

export function buildHttpResponse(
  status: number,
  statusText: string,
  body: string,
  headers: Record<string, string>,
  elapsedMs: number,
  setCookies?: string[],
): HttpResponsePayload {
  return {
    status,
    status_text: statusText,
    elapsed_ms: elapsedMs,
    headers,
    set_cookies: setCookies,
    body,
    body_base64: null,
    is_binary: false,
    body_size: new Blob([body]).size,
  };
}
