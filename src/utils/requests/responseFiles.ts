import type { HttpResponsePayload } from "../../types/requests/http";

export function responseHeader(response: HttpResponsePayload, name: string) {
  const entry = Object.entries(response.headers || {}).find(
    ([headerName]) => headerName.toLowerCase() === name.toLowerCase(),
  );
  return entry?.[1] || "";
}

export function responseMimeType(response: HttpResponsePayload) {
  return responseHeader(response, "content-type")
    .split(";")[0]
    .trim()
    .toLowerCase();
}

export function isBinaryResponse(response: HttpResponsePayload) {
  return response.is_binary ?? Boolean(response.body_base64);
}

export function isPreviewableBinary(response: HttpResponsePayload) {
  const mime = responseMimeType(response);
  return mime.startsWith("image/") || mime === "application/pdf";
}

export function isHtmlResponse(response: HttpResponsePayload) {
  const mime = responseMimeType(response);
  return mime === "text/html" || mime === "application/xhtml+xml";
}

export function responseBytes(response: HttpResponsePayload) {
  if (isBinaryResponse(response) && response.body_base64) {
    const binary = atob(response.body_base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  }
  return new TextEncoder().encode(response.body || "");
}

function extensionForMime(mime: string) {
  const knownExtensions: Record<string, string> = {
    "application/pdf": "pdf",
    "application/json": "json",
    "application/zip": "zip",
    "application/octet-stream": "bin",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/gif": "gif",
    "image/webp": "webp",
    "image/svg+xml": "svg",
    "text/html": "html",
    "text/csv": "csv",
    "text/plain": "txt",
    "text/xml": "xml",
  };
  if (knownExtensions[mime]) return knownExtensions[mime];
  const subtype = mime.split("/")[1]?.split("+")[0];
  return subtype && /^[a-z0-9.-]+$/i.test(subtype) ? subtype : "bin";
}

function safeFileName(value: string) {
  return (
    value
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
      .replace(/^\.+$/, "response")
      .trim() || "response"
  );
}

export function responseFileName(
  response: HttpResponsePayload,
  fallbackBaseName = "response",
) {
  const disposition = responseHeader(response, "content-disposition");
  const extendedName = disposition.match(
    /filename\*\s*=\s*UTF-8''([^;]+)/i,
  )?.[1];
  let headerName = extendedName;

  if (extendedName) {
    try {
      headerName = decodeURIComponent(
        extendedName.trim().replace(/^"|"$/g, ""),
      );
    } catch {
      headerName = extendedName;
    }
  } else {
    headerName = disposition.match(/filename\s*=\s*"?([^";]+)"?/i)?.[1];
  }

  const candidate = safeFileName(headerName || fallbackBaseName);
  if (/\.[a-z0-9]{1,10}$/i.test(candidate)) return candidate;
  return `${candidate}.${extensionForMime(responseMimeType(response))}`;
}

export async function downloadResponseFile(
  response: HttpResponsePayload,
  fallbackBaseName = "response",
) {
  const bytes = responseBytes(response);
  const mime = responseMimeType(response) || "application/octet-stream";
  const fileName = responseFileName(response, fallbackBaseName);
  const extension = fileName.split(".").pop() || "bin";
  const isTauri =
    typeof window !== "undefined" &&
    "__TAURI_INTERNALS__" in
      (window as Window & { __TAURI_INTERNALS__?: unknown });

  if (isTauri) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const filePath = await save({
      defaultPath: fileName,
      filters: [{ name: mime, extensions: [extension] }],
    });
    if (!filePath) return;

    const { writeFile } = await import("@tauri-apps/plugin-fs");
    await writeFile(filePath, bytes);
    return;
  }

  const objectUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
}
