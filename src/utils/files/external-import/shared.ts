import type { AuthConfig, ParamItem } from "../../../types/requests/http";
import type {
  ExternalSourceId,
  ImportedBundle,
  ImportedRequest,
  RawParam,
  RawRequest,
  VariableSyntax,
} from "./types";

export type JsonRecord = Record<string, unknown>;

export function isRecord(value: unknown): value is JsonRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function asString(value: unknown, fallback = ""): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return fallback;
}

export function asRecord(value: unknown): JsonRecord {
  return isRecord(value) ? value : {};
}

export function records(value: unknown): JsonRecord[] {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}

export function asNumber(value: unknown, fallback = 0): number {
  const number = typeof value === "string" ? Number(value) : value;
  return typeof number === "number" && Number.isFinite(number) ? number : fallback;
}

export function parseJson(content: string): unknown {
  try {
    return JSON.parse(content.replace(/^\uFEFF/, ""));
  } catch {
    return undefined;
  }
}

/** Reads key/value lists in the shapes used by the supported clients. */
export function rawParams(value: unknown): RawParam[] {
  if (Array.isArray(value)) {
    return value.filter(isRecord).flatMap((entry) => {
      const key = asString(entry.key ?? entry.name);
      if (!key) return [];
      const disabled = entry.disabled === true ||
        entry.enabled === false ||
        entry.active === false ||
        entry.isActive === false ||
        entry.isEnabled === false ||
        entry.isDisabled === true;
      return [{ key, value: asString(entry.value), enabled: !disabled }];
    });
  }
  if (isRecord(value)) {
    return Object.entries(value).map(([key, item]) => ({
      key,
      value: asString(item),
      enabled: true,
    }));
  }
  return [];
}

export function normalizeVariables(text: string, syntax: VariableSyntax): string {
  if (!text) return text;
  switch (syntax) {
    case "insomnia":
      return text.replace(
        /\{\{\s*_\.([\w.-]+)\s*\}\}/g,
        (_, name: string) => `{{${name}}}`,
      );
    case "yaak":
      return text.replace(
        /\$\{\[\s*([\w.-]+)\s*\]\}/g,
        (_, name: string) => `{{${name}}}`,
      );
    case "hoppscotch":
      return text.replace(/<<\s*([\w.-]+)\s*>>/g, (_, name: string) => `{{${name}}}`);
    case "dollar":
      return text
        .replace(/\$\{\s*([\w.-]+)\s*\}/g, (_, name: string) => `{{${name}}}`)
        .replace(/\$([A-Za-z_]\w*)/g, (_, name: string) => `{{${name}}}`);
    case "soapui":
      return text.replace(
        /\$\{#(?:Project|TestSuite|TestCase|Global|Env)#([\w.-]+)\}/g,
        (_, name: string) => `{{${name}}}`,
      );
    default:
      return text;
  }
}

function decodeComponent(input: string) {
  try {
    return decodeURIComponent(input.replace(/\+/g, " "));
  } catch {
    return input;
  }
}

export function splitUrlQuery(url: string): { url: string; query: RawParam[] } {
  const queryStart = url.indexOf("?");
  if (queryStart < 0) return { url, query: [] };
  const hashStart = url.indexOf("#", queryStart);
  const query = url.slice(queryStart + 1, hashStart < 0 ? undefined : hashStart);
  return {
    url: `${url.slice(0, queryStart)}${hashStart < 0 ? "" : url.slice(hashStart)}`,
    query: query.split("&").filter(Boolean).flatMap((part) => {
      const [key = "", ...value] = part.split("=");
      const decodedKey = decodeComponent(key);
      return decodedKey ? [{ key: decodedKey, value: decodeComponent(value.join("=")), enabled: true }] : [];
    }),
  };
}

function paramItems(entries: RawParam[], prefix: string, syntax: VariableSyntax): ParamItem[] {
  return entries.filter((entry) => entry.key).map((entry, index) => ({
    id: `${prefix}-${index}-${entry.key}`,
    key: normalizeVariables(entry.key, syntax),
    value: normalizeVariables(entry.value, syntax),
    enabled: entry.enabled !== false,
    show: entry.enabled !== false,
    isApiKey: false,
  }));
}

function normalizeAuthVariables(auth: AuthConfig | undefined, syntax: VariableSyntax): AuthConfig {
  if (!auth) return { type: "none" };
  return Object.fromEntries(
    Object.entries(auth).map(([key, value]) => [
      key,
      typeof value === "string" && key !== "type" ? normalizeVariables(value, syntax) : value,
    ]),
  ) as AuthConfig;
}

/** Maps auth descriptions from the supported clients into Carteiro's auth model. */
export function authFrom(
  type: unknown,
  read: (...keys: string[]) => string,
): AuthConfig {
  const normalized = asString(type).toLowerCase().replace(/[\s_-]/g, "");
  if (["bearer", "bearertoken", "token"].includes(normalized)) {
    return { type: "bearer", bearerToken: read("token", "bearer", "bearerToken", "value") };
  }
  if (["basic", "basicauth"].includes(normalized)) {
    return {
      type: "basic",
      basicUsername: read("username", "user", "basicUsername"),
      basicPassword: read("password", "pass", "basicPassword"),
    };
  }
  if (["apikey", "apikeyauth"].includes(normalized)) {
    const addTo = read("in", "addTo", "placement", "location", "addto").toLowerCase();
    return {
      type: "apiKey",
      apiKeyKey: read("key", "name", "apiKeyKey"),
      apiKeyValue: read("value", "apiKeyValue"),
      apiKeyAddTo: addTo.includes("query") ? "query" : "header",
    };
  }
  if (normalized === "digest") {
    return {
      type: "digest",
      digestUsername: read("username", "user"),
      digestPassword: read("password", "pass"),
    };
  }
  if (normalized === "oauth2") {
    return { type: "oauth2", oauth2Token: read("accessToken", "access_token", "token") };
  }
  if (normalized === "ntlm") {
    return {
      type: "ntlm",
      ntlmUsername: read("username"),
      ntlmPassword: read("password"),
      ntlmDomain: read("domain"),
      ntlmWorkstation: read("workstation"),
    };
  }
  if (["awsv4", "awssignature", "aws", "iam"].includes(normalized)) {
    return {
      type: "awsSignature",
      awsAccessKeyId: read("accessKey", "accessKeyId"),
      awsSecretAccessKey: read("secretKey", "secretAccessKey"),
      awsSessionToken: read("sessionToken"),
      awsRegion: read("region"),
      awsService: read("service"),
    };
  }
  return { type: "none" };
}

/** Builds an auth reader for objects such as `{ token }` and lists such as `[{ key, value }]`. */
export function authReader(...sources: unknown[]) {
  return (...keys: string[]) => {
    for (const source of sources) {
      if (Array.isArray(source)) {
        const entry = records(source).find((item) => keys.includes(asString(item.key ?? item.name)));
        if (entry) return asString(entry.value);
      } else if (isRecord(source)) {
        for (const key of keys) {
          if (source[key] !== undefined && !isRecord(source[key])) return asString(source[key]);
        }
      }
    }
    return "";
  };
}

export class BundleBuilder {
  readonly bundle: ImportedBundle;
  private sequence = 0;

  constructor(
    source: ExternalSourceId,
    name: string,
    private readonly syntax: VariableSyntax = "mustache",
  ) {
    this.bundle = { source, name, folders: [], requests: [], environments: [], flows: [] };
  }

  private nextId(kind: string) {
    this.sequence += 1;
    return `import-${kind}-${this.sequence}`;
  }

  addFolder(name: string, parentId: string | null = null): string {
    const id = this.nextId("folder");
    this.bundle.folders.push({
      id,
      name: name.trim() || "Pasta",
      parentId,
      order: this.bundle.folders.filter((folder) => folder.parentId === parentId).length,
    });
    return id;
  }

  addRequest(raw: RawRequest, folderId: string | null = null): ImportedRequest | undefined {
    const rawUrl = normalizeVariables(asString(raw.url).trim(), this.syntax);
    if (!rawUrl) return undefined;
    const split = splitUrlQuery(rawUrl);
    const id = this.nextId("request");
    const query = raw.queryParams?.length ? raw.queryParams : split.query;
    const headerAuth = !raw.auth || raw.auth.type === "none" ? authFromHeaders(raw.headers ?? []) : undefined;
    const request: ImportedRequest = {
      id,
      folderId,
      order: this.bundle.requests.filter((item) => item.folderId === folderId).length,
      name: raw.name?.trim() || split.url,
      method: (asString(raw.method, "GET").trim().toUpperCase() || "GET"),
      protocol: "http",
      url: split.url,
      queryParams: paramItems(query, `${id}-query`, this.syntax),
      headerParams: paramItems(headerAuth?.headers ?? raw.headers ?? [], `${id}-header`, this.syntax),
      auth: normalizeAuthVariables(headerAuth?.auth ?? raw.auth, this.syntax),
      reqBody: normalizeVariables(raw.body ?? "", this.syntax),
      preRequestScript: "",
      testScript: "",
      postRequestScript: "",
    };
    this.bundle.requests.push(request);
    return request;
  }

  addEnvironment(name: string, variables: RawParam[]) {
    this.bundle.environments.push({
      name: name.trim() || "Ambiente importado",
      variables: variables.filter((variable) => variable.key).map((variable) => ({
        key: variable.key,
        value: normalizeVariables(variable.value, this.syntax),
        enabled: variable.enabled !== false,
      })),
    });
  }

  addFlow(name: string, requestIds: string[], delayMs = 0) {
    const ids = requestIds.filter((id) => this.bundle.requests.some((request) => request.id === id));
    if (!ids.length) return;
    this.bundle.flows.push({ name: name.trim() || this.bundle.name, requestIds: ids, delayMs });
  }
}

/** Ordered request ids following the folder tree, as a collection runner would execute them. */
export function requestsInTreeOrder(bundle: ImportedBundle): string[] {
  const ordered: string[] = [];
  const visit = (folderId: string | null) => {
    const requests = bundle.requests
      .filter((request) => request.folderId === folderId)
      .map((request) => ({ kind: "request" as const, order: request.order, id: request.id }));
    const folders = bundle.folders
      .filter((folder) => folder.parentId === folderId)
      .map((folder) => ({ kind: "folder" as const, order: folder.order, id: folder.id }));
    for (const item of [...folders, ...requests].sort((a, b) => a.order - b.order)) {
      if (item.kind === "request") ordered.push(item.id);
      else visit(item.id);
    }
  };
  visit(null);
  return ordered;
}

export function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCharCode(parseInt(code, 16)))
    .replace(/&amp;/g, "&");
}

export function fileBaseName(fileName: string) {
  return fileName
    .split(/[/\\]/)
    .pop()
    ?.replace(/\.[^.]+$/, "")
    .replace(/\.(postman_[a-z]+|firecamp_[a-z]+|arc|posting|insomnia|yaak|hoppscotch|restfox|thunder)$/i, "")
    .replace(/-soapui-project$/i, "") || "Importação";
}

function decodeBase64(value: string) {
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(value), (character) => character.charCodeAt(0)));
  } catch {
    return "";
  }
}

/** Moves an `Authorization: Bearer|Basic` header into auth for exports that only keep raw headers. */
function authFromHeaders(headers: RawParam[]): { auth: AuthConfig; headers: RawParam[] } | undefined {
  const index = headers.findIndex((header) => header.key.toLowerCase() === "authorization" && header.enabled !== false);
  if (index < 0) return undefined;
  const value = headers[index].value.trim();
  const rest = headers.filter((_, position) => position !== index);
  const bearer = /^bearer\s+(.+)$/i.exec(value);
  if (bearer) return { auth: { type: "bearer", bearerToken: bearer[1].trim() }, headers: rest };
  const basic = /^basic\s+(.+)$/i.exec(value);
  const decoded = basic ? decodeBase64(basic[1].trim()) : "";
  if (decoded.includes(":")) {
    const separator = decoded.indexOf(":");
    return {
      auth: { type: "basic", basicUsername: decoded.slice(0, separator), basicPassword: decoded.slice(separator + 1) },
      headers: rest,
    };
  }
  return undefined;
}

/**
 * Directory segments of a selected file. Browser picks (`browser-file://<id>/name`)
 * carry no real directory, so they yield none.
 */
export function directoryOf(path: string) {
  if (/^browser-file:\/\//.test(path)) return [];
  const parts = path.split(/[/\\]/);
  parts.pop();
  return parts;
}
