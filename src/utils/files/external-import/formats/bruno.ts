import { asNumber, asRecord, asString, authFrom, authReader, BundleBuilder, fileBaseName, isRecord, rawParams, records, directoryOf } from "../shared";
import type { ExternalFile, ImportedBundle, RawParam, RawRequest } from "../types";
import { bodyText, sortBy, type FormatParser } from "./common";

const HTTP_BLOCKS = ["get", "post", "put", "patch", "delete", "head", "options", "trace", "connect"];

/** Splits a `.bru` document into its top-level blocks; Bruno always closes blocks at column 0. */
export function bruBlocks(content: string): Map<string, string> {
  const blocks = new Map<string, string>();
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const start = lines[index].match(/^([\w:-]+)\s*([{[])\s*$/);
    if (!start) continue;
    const close = start[2] === "{" ? "}" : "]";
    const body: string[] = [];
    for (index += 1; index < lines.length && lines[index].trimEnd() !== close; index += 1) body.push(lines[index]);
    const indent = Math.min(...body.filter((line) => line.trim()).map((line) => line.match(/^\s*/)![0].length), 2);
    blocks.set(start[1].toLowerCase(), body.map((line) => line.slice(Number.isFinite(indent) ? indent : 0)).join("\n").trim());
  }
  return blocks;
}

export function bruDictionary(block = ""): RawParam[] {
  return block.split("\n").flatMap((line) => {
    const separator = line.indexOf(":");
    if (separator <= 0) return [];
    const rawKey = line.slice(0, separator).trim();
    const enabled = !rawKey.startsWith("~");
    return [{ key: rawKey.replace(/^~/, ""), value: line.slice(separator + 1).trim(), enabled }];
  });
}

function bruRequest(blocks: Map<string, string>, fallbackName: string): (RawRequest & { seq: number }) | undefined {
  const method = HTTP_BLOCKS.find((name) => blocks.has(name));
  if (!method) return undefined;
  const meta = Object.fromEntries(bruDictionary(blocks.get("meta")).map((entry) => [entry.key, entry.value]));
  const http = Object.fromEntries(bruDictionary(blocks.get(method)).map((entry) => [entry.key, entry.value]));
  const authMode = http.auth || "none";
  const authBlock = Object.fromEntries(bruDictionary(blocks.get(`auth:${authMode}`)).map((entry) => [entry.key, entry.value]));
  const bodyMode = (http.body || "none").toLowerCase();
  const bodyKey = [...blocks.keys()].find((key) => key.toLowerCase() === `body:${bodyMode}`);
  let body = bodyKey ? blocks.get(bodyKey) ?? "" : "";
  if (bodyMode === "form-urlencoded" || bodyMode === "multipart-form") {
    body = bruDictionary(body).filter((entry) => entry.enabled).map((entry) => `${entry.key}=${entry.value}`)
      .join(bodyMode === "form-urlencoded" ? "&" : "\n");
  }
  return {
    seq: asNumber(meta.seq, Number.MAX_SAFE_INTEGER),
    name: meta.name || fallbackName,
    method,
    url: http.url ?? "",
    queryParams: bruDictionary(blocks.get("params:query") ?? blocks.get("query")),
    headers: bruDictionary(blocks.get("headers")),
    auth: authFrom(authMode, authReader(authBlock)),
    body,
  };
}

export function isBruRequest(content: string) {
  return HTTP_BLOCKS.some((name) => new RegExp(`^${name}\\s*\\{`, "im").test(content));
}

function bruEnvironment(content: string): RawParam[] {
  const blocks = bruBlocks(content);
  const secrets = (blocks.get("vars:secret") ?? "").split(/[\n,]/).map((name) => name.trim()).filter(Boolean)
    .map((name) => ({ key: name.replace(/^~/, ""), value: "", enabled: !name.startsWith("~") }));
  return [...bruDictionary(blocks.get("vars")), ...secrets];
}

/**
 * Builds one bundle from the files of a Bruno collection folder (`bruno.json`,
 * `*.bru` requests, `folder.bru` and `environments/*.bru`). Folders are inferred
 * from the selected paths when the platform exposes them.
 */
export function parseBrunoFiles(files: ExternalFile[]): ImportedBundle {
  const config = files.find((file) => file.name.toLowerCase() === "bruno.json");
  const configData = config ? asRecord(JSON.parse(config.content)) : {};
  const bruFiles = files.filter((file) => file.name.toLowerCase().endsWith(".bru"));
  const rootDir = config
    ? directoryOf(config.path)
    : bruFiles.map((file) => directoryOf(file.path)).reduce<string[] | undefined>((common, dir) => {
      if (!common) return dir.filter((part) => part.toLowerCase() !== "environments");
      const length = common.findIndex((part, index) => dir[index] !== part);
      return length < 0 ? common : common.slice(0, length);
    }, undefined) ?? [];
  const name = asString(configData.name) || rootDir[rootDir.length - 1] || fileBaseName(bruFiles[0]?.name ?? "Bruno");
  const builder = new BundleBuilder("bruno", name);
  const relativeDir = (file: ExternalFile) => {
    const dir = directoryOf(file.path);
    return rootDir.every((part, index) => dir[index] === part) ? dir.slice(rootDir.length) : [];
  };

  const folderMeta = new Map<string, { name: string; seq: number }>();
  for (const file of bruFiles.filter((item) => item.name.toLowerCase() === "folder.bru")) {
    const meta = Object.fromEntries(bruDictionary(bruBlocks(file.content).get("meta")).map((entry) => [entry.key, entry.value]));
    folderMeta.set(relativeDir(file).join("/"), { name: meta.name, seq: asNumber(meta.seq, Number.MAX_SAFE_INTEGER) });
  }

  const requests = bruFiles.flatMap((file) => {
    const lower = file.name.toLowerCase();
    if (lower === "folder.bru" || lower === "collection.bru" || !isBruRequest(file.content)) return [];
    const request = bruRequest(bruBlocks(file.content), fileBaseName(file.name));
    return request ? [{ request, dir: relativeDir(file) }] : [];
  });

  const folderIds = new Map<string, string>();
  const ensureFolder = (dir: string[]): string | null => {
    if (!dir.length) return null;
    const key = dir.join("/");
    if (!folderIds.has(key)) {
      const parent = ensureFolder(dir.slice(0, -1));
      folderIds.set(key, builder.addFolder(folderMeta.get(key)?.name || dir[dir.length - 1], parent));
    }
    return folderIds.get(key)!;
  };
  const folderSeq = (dir: string[]) => folderMeta.get(dir.join("/"))?.seq ?? Number.MAX_SAFE_INTEGER;
  const dirs = [...new Set(requests.map((item) => item.dir.join("/")))]
    .map((key) => (key ? key.split("/") : []))
    .sort((a, b) => a.length - b.length || folderSeq(a) - folderSeq(b));
  for (const dir of dirs) ensureFolder(dir);
  for (const { request, dir } of sortBy(requests, (item) => item.request.seq)) {
    const { seq: _seq, ...raw } = request;
    builder.addRequest(raw, ensureFolder(dir));
  }

  for (const file of bruFiles) {
    const lower = file.name.toLowerCase();
    if (lower === "folder.bru" || lower === "collection.bru" || isBruRequest(file.content)) continue;
    if (/^\s*vars(:secret)?\s*[{[]/m.test(file.content)) builder.addEnvironment(fileBaseName(file.name), bruEnvironment(file.content));
  }
  return builder.bundle;
}

function brunoJsonRequest(item: Record<string, unknown>): RawRequest {
  const request = asRecord(item.request);
  const auth = asRecord(request.auth);
  const mode = asString(auth.mode);
  const body = asRecord(request.body);
  const bodyMode = asString(body.mode);
  const params = records(request.params);
  return {
    name: asString(item.name),
    method: asString(request.method, "GET"),
    url: asString(request.url),
    queryParams: rawParams(params.filter((param) => asString(param.type, "query") === "query")),
    headers: rawParams(request.headers),
    auth: authFrom(mode, authReader(auth[mode], auth)),
    body: bodyMode && typeof body[bodyMode] === "string" ? asString(body[bodyMode]) : bodyText(body[bodyMode] ? { [bodyMode]: body[bodyMode] } : body),
  };
}

function addBrunoJsonItems(builder: BundleBuilder, items: unknown, folderId: string | null) {
  for (const item of sortBy(records(items), (entry) => asNumber(entry.seq, Number.MAX_SAFE_INTEGER))) {
    if (item.type === "folder" || Array.isArray(item.items)) {
      addBrunoJsonItems(builder, item.items, builder.addFolder(asString(item.name), folderId));
    } else if (isRecord(item.request)) {
      builder.addRequest(brunoJsonRequest(item), folderId);
    }
  }
}

/** Bruno collection JSON export (`Share > Export > Bruno Collection`). */
export const brunoJsonParser: FormatParser = {
  id: "bruno",
  detect: ({ data }) => isRecord(data) && Array.isArray(data.items) &&
    (isRecord(data.brunoConfig) || records(data.items).some((item) => /^(http|graphql)-request$/.test(asString(item.type)))),
  parse: ({ data, file }) => {
    const root = asRecord(data);
    const builder = new BundleBuilder("bruno", asString(root.name) || fileBaseName(file.name));
    addBrunoJsonItems(builder, root.items, null);
    for (const environment of records(root.environments)) {
      builder.addEnvironment(asString(environment.name), rawParams(environment.variables));
    }
    return [builder.bundle];
  },
};

/** Bruno environment exported as JSON (`{ name, variables: [{ name, value, enabled, secret }] }`). */
export const brunoEnvironmentJsonParser: FormatParser = {
  id: "bruno",
  detect: ({ data }) => {
    if (!isRecord(data)) return false;
    const list = Array.isArray(data.environments) ? records(data.environments) : [data];
    return list.length > 0 && list.every((env) => typeof env.name === "string" && Array.isArray(env.variables) &&
      records(env.variables).every((variable) => "name" in variable && "secret" in variable));
  },
  parse: ({ data, file }) => {
    const root = asRecord(data);
    const builder = new BundleBuilder("bruno", asString(root.name) || fileBaseName(file.name));
    for (const environment of Array.isArray(root.environments) ? records(root.environments) : [root]) {
      builder.addEnvironment(asString(environment.name), rawParams(environment.variables));
    }
    return [builder.bundle];
  },
};

function openCollectionRequest(item: Record<string, unknown>): RawRequest {
  const http = asRecord(item.http);
  const info = asRecord(item.info);
  const auth = asRecord(http.auth);
  const body = asRecord(http.body);
  const params = records(http.params);
  const disabled = (entries: Record<string, unknown>[]) =>
    entries.map((entry) => ({ ...entry, enabled: entry.disabled !== true }));
  return {
    name: asString(info.name ?? item.name),
    method: asString(http.method, "GET"),
    url: asString(http.url),
    queryParams: rawParams(disabled(params.filter((param) => asString(param.type, "query") === "query"))),
    headers: rawParams(disabled(records(http.headers))),
    auth: authFrom(auth.type, authReader(auth)),
    body: typeof body.data === "string"
      ? body.data
      : records(body.data).filter((entry) => entry.disabled !== true)
        .map((entry) => `${asString(entry.name)}=${asString(entry.value)}`)
        .join(asString(body.type) === "form-urlencoded" ? "&" : "\n"),
  };
}

function addOpenCollectionItems(builder: BundleBuilder, items: unknown, folderId: string | null) {
  const seq = (item: Record<string, unknown>) => asNumber(asRecord(item.info).seq, Number.MAX_SAFE_INTEGER);
  for (const item of sortBy(records(items), seq)) {
    const type = asString(asRecord(item.info).type ?? item.type);
    if (type === "folder" || Array.isArray(item.items)) {
      addOpenCollectionItems(builder, item.items, builder.addFolder(asString(asRecord(item.info).name ?? item.name), folderId));
    } else if (isRecord(item.http)) {
      builder.addRequest(openCollectionRequest(item), folderId);
    }
  }
}

/**
 * Bruno OpenCollection YAML (current "Export collection" format and Bruno's YAML
 * storage): `opencollection`, `info`, `config.environments`, `items`.
 * A single request file (`info.type: http` + `http`) is also accepted.
 */
export const openCollectionParser: FormatParser = {
  id: "bruno",
  detect: ({ data }) => isRecord(data) && (
    "opencollection" in data ||
    (isRecord(data.info) && isRecord(data.http) && typeof asRecord(data.http).url === "string")
  ),
  parse: ({ data, file }) => {
    const root = asRecord(data);
    const builder = new BundleBuilder("bruno", asString(asRecord(root.info).name) || fileBaseName(file.name));
    if (isRecord(root.http)) builder.addRequest(openCollectionRequest(root), null);
    addOpenCollectionItems(builder, root.items, null);
    for (const environment of records(asRecord(root.config).environments ?? root.environments)) {
      builder.addEnvironment(
        asString(environment.name),
        records(environment.variables).map((variable) => ({
          key: asString(variable.name),
          value: isRecord(variable.value) ? asString(variable.value.data) : asString(variable.value),
          enabled: variable.disabled !== true,
        })),
      );
    }
    return [builder.bundle];
  },
};
