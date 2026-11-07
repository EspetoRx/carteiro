import type { BodyType } from "../../types/requests/http";

export interface MultipartField {
  kind: "field";
  name: string;
  value: string;
  enabled: boolean;
}

export interface MultipartFile {
  kind: "file";
  name: string;
  filename: string;
  contentType: string;
  dataBase64: string;
  enabled: boolean;
}

export type MultipartPart = MultipartField | MultipartFile;

interface MultipartBody {
  __carteiroMultipart: 1;
  parts: MultipartPart[];
}

export function isMultipartBody(body: string) {
  try {
    const parsed: unknown = JSON.parse(body);
    return (
      typeof parsed === "object" &&
      parsed !== null &&
      "__carteiroMultipart" in parsed &&
      parsed.__carteiroMultipart === 1
    );
  } catch {
    return false;
  }
}

export function parseMultipartBody(body: string): MultipartPart[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    throw new Error("Multipart form data is invalid. Reopen the form and review its fields.");
  }
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("__carteiroMultipart" in parsed) ||
    parsed.__carteiroMultipart !== 1 ||
    !("parts" in parsed) ||
    !Array.isArray(parsed.parts)
  ) {
    throw new Error("Multipart form data is invalid. Reopen the form and review its fields.");
  }

  return parsed.parts.map((part, index) => {
    if (
      typeof part !== "object" ||
      part === null ||
      (part.kind !== "field" && part.kind !== "file") ||
      typeof part.name !== "string" ||
      typeof part.enabled !== "boolean"
    ) {
      throw new Error(`Multipart entry ${index + 1} is invalid.`);
    }
    if (part.kind === "field") {
      if (typeof part.value !== "string") {
        throw new Error(`Multipart field ${index + 1} has no text value.`);
      }
      return part as MultipartField;
    }
    if (
      typeof part.filename !== "string" ||
      typeof part.contentType !== "string" ||
      typeof part.dataBase64 !== "string"
    ) {
      throw new Error(`Multipart file ${index + 1} is missing file data.`);
    }
    return part as MultipartFile;
  });
}

export function requestBodyBytes(value: string, description = "request body") {
  try {
    const binary = atob(value);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    throw new Error(`The ${description} contains invalid encoded data.`);
  }
}

function safeDispositionValue(value: string) {
  return value.replace(/[\r\n"]/g, "_");
}

function encodeBytesBase64(bytes: Uint8Array) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function combineBytes(chunks: Uint8Array[]) {
  const size = chunks.reduce((total, chunk) => total + chunk.length, 0);
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

export async function encodeRequestBody(
  body: string,
  bodyType: BodyType,
  resolve: (value: string) => string,
): Promise<{ body: string | null; bodyBase64: string | null; contentType?: string }> {
  if (bodyType !== "multipart") {
    return { body: body || null, bodyBase64: null };
  }

  const parts = parseMultipartBody(body).filter((part) => part.enabled);
  const boundary = `----Carteiro-${crypto.randomUUID().replace(/-/g, "")}`;
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];

  for (const [index, part] of parts.entries()) {
    const name = safeDispositionValue(resolve(part.name));
    chunks.push(encoder.encode(`--${boundary}\r\n`));
    if (part.kind === "field") {
      chunks.push(
        encoder.encode(
          `Content-Disposition: form-data; name="${name}"\r\n\r\n${resolve(part.value)}\r\n`,
        ),
      );
      continue;
    }
    if (!part.filename) {
      throw new Error(`Multipart file ${index + 1} needs a filename.`);
    }
    const filename = safeDispositionValue(part.filename);
    const asciiFilename = filename.replace(/[^\x20-\x7e]/g, "_");
    const encodedFilename = encodeURIComponent(part.filename)
      .replace(/['()*]/g, (character) =>
        `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
      );
    const contentType = part.contentType.replace(/[\r\n]/g, "") || "application/octet-stream";
    chunks.push(
      encoder.encode(
        `Content-Disposition: form-data; name="${name}"; filename="${asciiFilename}"; filename*=UTF-8''${encodedFilename}\r\nContent-Type: ${contentType}\r\n\r\n`,
      ),
    );
    chunks.push(requestBodyBytes(part.dataBase64, `multipart file ${index + 1}`));
    chunks.push(encoder.encode("\r\n"));
  }
  chunks.push(encoder.encode(`--${boundary}--\r\n`));

  const bytes = combineBytes(chunks);
  return {
    body: null,
    bodyBase64: encodeBytesBase64(bytes),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

export function inferBodyType(headers: Record<string, string>, body: string): BodyType {
  const contentType = Object.entries(headers).find(
    ([name]) => name.toLowerCase() === "content-type",
  )?.[1]?.toLowerCase();
  if (contentType?.includes("multipart/form-data")) return "multipart";
  if (contentType?.includes("application/x-www-form-urlencoded")) return "urlencoded";
  if (contentType?.includes("json")) return "json";
  if (contentType?.startsWith("text/")) return "text";
  if (isMultipartBody(body)) return "multipart";
  return "json";
}

export function createMultipartBody(parts: MultipartPart[]) {
  const body: MultipartBody = { __carteiroMultipart: 1, parts };
  return JSON.stringify(body);
}
