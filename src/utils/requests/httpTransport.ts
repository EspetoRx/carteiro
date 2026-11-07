import { invoke, isTauri } from "@tauri-apps/api/core";
import type { HttpResponsePayload } from "../../types/requests/http";
import type { RequestSettings } from "./requestSettings";

interface SendHttpRequestCommand {
  request: {
    url: string;
    method: string;
    headers: Record<string, string>;
    body: string | null;
    bodyBase64?: string | null;
    auth: { username: string; password: string } | null;
    settings: RequestSettings;
  };
}

type DesktopHttpResponsePayload = Omit<HttpResponsePayload, "elapsed_ms"> & {
  elapsed_ms?: number;
  elapsedMs?: number;
};

const browserRequestControllers = new Map<string, AbortController>();

const FORBIDDEN_HEADERS = new Set([
  "accept-charset",
  "accept-encoding",
  "access-control-request-headers",
  "access-control-request-method",
  "connection",
  "content-length",
  "cookie",
  "date",
  "dnt",
  "expect",
  "host",
  "keep-alive",
  "origin",
  "permissions-policy",
  "referer",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "user-agent",
  "via",
  "cookie2",
]);

const BROWSER_MANAGED_HEADERS = new Set([
  "accept-encoding",
  "connection",
  "host",
  "user-agent",
]);

export function isBrowserManagedHeader(name: string) {
  return BROWSER_MANAGED_HEADERS.has(name.toLowerCase());
}

function assertBrowserRequestSupported({
  request,
}: SendHttpRequestCommand) {
  const unsupportedFeatures: string[] = [];
  if (request.settings.httpVersion === "1.1") {
    unsupportedFeatures.push("forcing HTTP/1.1");
  }
  if (request.settings.verifySslCertificate === false) {
    unsupportedFeatures.push("disabling SSL verification");
  }
  if (request.settings.activeProxyId) {
    unsupportedFeatures.push("proxy profiles");
  }
  if (request.settings.activeCertificateId) {
    unsupportedFeatures.push("client certificate profiles");
  }
  if (request.auth) unsupportedFeatures.push("Digest authentication");
  if (unsupportedFeatures.length) {
    throw new Error(
      `The browser cannot use ${unsupportedFeatures.join(", ")}. Disable these options or send the request from the desktop app.`,
    );
  }

  for (const name of Object.keys(request.headers)) {
    const normalized = name.toLowerCase();
    if (
      FORBIDDEN_HEADERS.has(normalized) ||
      normalized.startsWith("proxy-") ||
      normalized.startsWith("sec-")
    ) {
      throw new Error(
        `The browser does not allow the "${name}" request header. Browser-managed headers and cookies cannot be set manually.`,
      );
    }
  }
}

function isBinaryResponse(contentType: string | null, bytes: Uint8Array) {
  const mime = contentType?.split(";")[0]?.trim().toLowerCase();
  if (
    mime &&
    (mime.startsWith("image/") ||
      mime === "application/pdf" ||
      mime === "application/octet-stream" ||
      mime === "application/zip" ||
      mime.startsWith("audio/") ||
      mime.startsWith("video/") ||
      mime.startsWith("font/"))
  ) {
    return true;
  }
  if (
    mime &&
    (mime.startsWith("text/") ||
      mime.includes("json") ||
      mime.includes("xml") ||
      mime.includes("javascript") ||
      mime.includes("ecmascript") ||
      mime === "application/x-www-form-urlencoded")
  ) {
    return false;
  }
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return false;
  } catch {
    return true;
  }
}

function encodeBase64(bytes: Uint8Array) {
  const chunkSize = 0x8000;
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function readResponseBytes(
  response: Response,
  maxResponseSizeMb: number,
): Promise<Uint8Array> {
  const maxBytes =
    maxResponseSizeMb > 0 ? maxResponseSizeMb * 1024 * 1024 : Infinity;
  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new Error(
      `The response exceeds the configured ${maxResponseSizeMb} MB size limit.`,
    );
  }

  if (!response.body) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length > maxBytes) {
      throw new Error(
        `The response exceeds the configured ${maxResponseSizeMb} MB size limit.`,
      );
    }
    return bytes;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        throw new Error(
          `The response exceeds the configured ${maxResponseSizeMb} MB size limit.`,
        );
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

async function sendBrowserRequest({
  request,
}: SendHttpRequestCommand, requestId: string): Promise<HttpResponsePayload> {
  assertBrowserRequestSupported({ request });

  const controller = new AbortController();
  browserRequestControllers.set(requestId, controller);
  const timeout =
    request.settings.requestTimeoutMs > 0
      ? window.setTimeout(
          () => controller.abort(),
          request.settings.requestTimeoutMs,
        )
      : undefined;
  const startedAt = performance.now();

  try {
    let body: BodyInit | null = request.body;
    if (request.bodyBase64) {
      const binary = atob(request.bodyBase64);
      const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
      body = new Blob([bytes]);
    }
    const response = await fetch(request.url, {
      method: request.method,
      headers: request.headers,
      body,
      credentials: "include",
      signal: controller.signal,
    });
    const bytes = await readResponseBytes(
      response,
      request.settings.maxResponseSizeMb,
    );
    const headers: Record<string, string> = {};
    response.headers.forEach((value, name) => {
      headers[name] = value;
    });
    const binary = isBinaryResponse(
      response.headers.get("content-type"),
      bytes,
    );
    const elapsedMs = Math.max(
      0,
      Math.round(performance.now() - startedAt),
    );

    return {
      status: response.status,
      status_text: response.statusText,
      elapsed_ms: elapsedMs,
      headers,
      body: binary ? "" : new TextDecoder().decode(bytes),
      body_base64: binary ? encodeBase64(bytes) : null,
      is_binary: binary,
      body_size: bytes.byteLength,
    };
  } catch (error) {
    if (controller.signal.aborted) {
      if (controller.signal.reason === "Request cancelled by user.") {
        throw new Error("Request cancelled by user.");
      }
      throw new Error(
        `The request timed out after ${request.settings.requestTimeoutMs} ms.`,
      );
    }
    if (error instanceof TypeError) {
      throw new Error(
        `The browser could not access ${request.url}. The target must allow CORS for this app; requests are sent directly from your browser and are never proxied through the app server. ${error.message}`,
      );
    }
    throw error;
  } finally {
    browserRequestControllers.delete(requestId);
    if (timeout !== undefined) window.clearTimeout(timeout);
  }
}

export function isDesktopRuntime() {
  return isTauri();
}

export function sendHttpRequest(
  command: SendHttpRequestCommand,
  requestId: string,
): Promise<HttpResponsePayload> {
  if (!isTauri()) return sendBrowserRequest(command, requestId);

  return invoke<DesktopHttpResponsePayload>("send_request", {
        request: command.request,
        requestId,
      }).then((response) => {
    const elapsedMs = response.elapsed_ms ?? response.elapsedMs;
    if (typeof elapsedMs !== "number" || !Number.isFinite(elapsedMs)) {
      throw new Error("The HTTP response did not include its elapsed time.");
    }
    return { ...response, elapsed_ms: elapsedMs };
  });
}

export async function cancelHttpRequest(requestId: string): Promise<boolean> {
  if (isTauri()) {
    return invoke<boolean>("cancel_request", { requestId });
  }

  const controller = browserRequestControllers.get(requestId);
  if (!controller) return false;
  controller.abort("Request cancelled by user.");
  return true;
}
