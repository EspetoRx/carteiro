import {
  asRecord,
  asString,
  authFrom,
  authReader,
  BundleBuilder,
  fileBaseName,
  isRecord,
  rawParams,
  records,
} from "../shared";
import type { ExternalSourceId, ImportedBundle, RawParam, RawRequest } from "../types";
import { bodyText, type FormatParser, type ParsedInput } from "./common";

function postmanUrl(value: unknown): { url: string; query?: RawParam[] } {
  if (typeof value === "string") return { url: value };
  if (!isRecord(value)) return { url: "" };
  const query = Array.isArray(value.query) ? rawParams(value.query) : undefined;
  if (typeof value.raw === "string") return { url: value.raw, query };
  const join = (part: unknown, separator: string) =>
    Array.isArray(part) ? part.map((item) => asString(item)).filter(Boolean).join(separator) : asString(part);
  const host = join(value.host, ".");
  if (!host) return { url: "" };
  const protocol = asString(value.protocol);
  const port = asString(value.port);
  const path = join(value.path, "/");
  return { url: `${protocol ? `${protocol}://` : ""}${host}${port ? `:${port}` : ""}${path ? `/${path}` : ""}`, query };
}

export function postmanAuth(value: unknown) {
  const auth = asRecord(value);
  const type = asString(auth.type);
  return authFrom(type, authReader(auth[type], auth));
}

/** Request object of Postman collections v2.0/v2.1 (also produced by Apidog, Yaak, Paw and API Dash exports). */
export function postmanRequest(request: unknown, name: string): RawRequest {
  if (typeof request === "string") return { name, method: "GET", url: request };
  const value = asRecord(request);
  const { url, query } = postmanUrl(value.url);
  return {
    name,
    method: asString(value.method, "GET"),
    url,
    queryParams: query,
    headers: rawParams(value.header ?? value.headers),
    auth: postmanAuth(value.auth),
    body: bodyText(value.body),
  };
}

function addItems(builder: BundleBuilder, items: unknown, folderId: string | null) {
  for (const item of records(items)) {
    if (Array.isArray(item.item)) {
      addItems(builder, item.item, builder.addFolder(asString(item.name), folderId));
    } else if (item.request !== undefined) {
      builder.addRequest(postmanRequest(item.request, asString(item.name)), folderId);
    }
  }
}

/** Postman collection v1 (`requests` + `folders` + `order`). */
function addV1Collection(builder: BundleBuilder, collection: Record<string, unknown>) {
  const requests = new Map(records(collection.requests).map((request) => [asString(request.id), request]));
  const used = new Set<string>();
  const addRequest = (id: string, folderId: string | null) => {
    const request = requests.get(id);
    if (!request || used.has(id)) return;
    used.add(id);
    const headers = typeof request.headers === "string"
      ? request.headers.split(/\r?\n/).flatMap((line) => {
        const separator = line.indexOf(":");
        return separator > 0 ? [{ key: line.slice(0, separator).trim(), value: line.slice(separator + 1).trim() }] : [];
      })
      : rawParams(request.headerData ?? request.headers);
    const body = asString(request.rawModeData) ||
      records(request.data).map((entry) => `${asString(entry.key)}=${asString(entry.value)}`).join("&");
    builder.addRequest({
      name: asString(request.name),
      method: asString(request.method, "GET"),
      url: asString(request.url),
      headers,
      auth: postmanAuth(request.auth),
      body,
    }, folderId);
  };
  const folders = new Map(records(collection.folders).map((folder) => [asString(folder.id), folder]));
  const addFolder = (id: string, parentId: string | null) => {
    const folder = folders.get(id);
    if (!folder) return;
    folders.delete(id);
    const folderId = builder.addFolder(asString(folder.name), parentId);
    for (const child of Array.isArray(folder.folders_order) ? folder.folders_order : []) addFolder(asString(child), folderId);
    for (const requestId of Array.isArray(folder.order) ? folder.order : []) addRequest(asString(requestId), folderId);
  };
  for (const id of Array.isArray(collection.folders_order) ? collection.folders_order : [...folders.keys()]) {
    addFolder(asString(id), null);
  }
  for (const id of [...folders.keys()]) addFolder(id, null);
  for (const id of Array.isArray(collection.order) ? collection.order : []) addRequest(asString(id), null);
  for (const id of requests.keys()) addRequest(id, null);
}

export function isPostmanCollection(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  return (isRecord(value.info) && Array.isArray(value.item)) ||
    (Array.isArray(value.requests) && typeof value.name === "string" && ("order" in value || "folders" in value) &&
      records(value.requests).some((request) => "url" in request && "method" in request));
}

export function isPostmanEnvironment(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && Array.isArray(value.values) && (typeof value.name === "string" || "_postman_variable_scope" in value);
}

export function parsePostmanCollection(
  collection: Record<string, unknown>,
  source: ExternalSourceId,
  fallbackName: string,
): ImportedBundle {
  const info = asRecord(collection.info);
  const name = asString(info.name ?? collection.name) || fallbackName;
  const builder = new BundleBuilder(source, name);
  if (Array.isArray(collection.item)) addItems(builder, collection.item, null);
  else addV1Collection(builder, collection);
  const variables = rawParams(collection.variable ?? collection.variables);
  if (variables.length) builder.addEnvironment(`${name} (variáveis da coleção)`, variables);
  return builder.bundle;
}

export function addPostmanEnvironment(builder: BundleBuilder, environment: Record<string, unknown>) {
  const scope = asString(environment._postman_variable_scope);
  const name = asString(environment.name) || (scope === "globals" ? "Globals" : builder.bundle.name);
  builder.addEnvironment(name, rawParams(environment.values));
}

export function postmanFamily(source: ExternalSourceId, detectExtra: (input: ParsedInput) => boolean = () => true): FormatParser {
  return {
    id: source,
    detect: (input) => detectExtra(input) && (isPostmanCollection(input.data) || isPostmanEnvironment(input.data)),
    parse: (input) => parsePostmanDocument(input, source),
  };
}

export function parsePostmanDocument(input: ParsedInput, source: ExternalSourceId = "postman"): ImportedBundle[] {
  const fallbackName = fileBaseName(input.file.name).replace(/\.postman_(collection|environment|globals)$/i, "");
  const data = input.data;
  if (isPostmanCollection(data)) return [parsePostmanCollection(data, source, fallbackName)];
  const builder = new BundleBuilder(source, fallbackName);
  if (isPostmanEnvironment(data)) addPostmanEnvironment(builder, data);
  return [builder.bundle];
}

/** Postman "Export data" dump: `{ collections: [...], environments: [...] }`. */
export const postmanDump: FormatParser = {
  id: "postman",
  detect: ({ data }) => isRecord(data) &&
    (records(data.collections).some(isPostmanCollection) ||
      (records(data.environments).some(isPostmanEnvironment) && !("resources" in data))),
  parse: ({ data, file }) => {
    const root = asRecord(data);
    const bundles = records(root.collections).filter(isPostmanCollection)
      .map((collection) => parsePostmanCollection(collection, "postman", fileBaseName(file.name)));
    const environments = [...records(root.environments), ...(isRecord(root.globals) ? [root.globals] : [])]
      .filter(isPostmanEnvironment);
    if (environments.length) {
      const builder = new BundleBuilder("postman", fileBaseName(file.name));
      for (const environment of environments) addPostmanEnvironment(builder, environment);
      if (bundles[0]) bundles[0].environments.push(...builder.bundle.environments);
      else bundles.push(builder.bundle);
    }
    return bundles;
  },
};
