import {
  asNumber,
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
import type { AuthConfig } from "../../../../types/requests/http";
import type { ImportedBundle, RawParam } from "../types";
import { bodyText, flattenVariables, sortBy, type FormatParser } from "./common";

type JsonRecord = Record<string, unknown>;

/* ------------------------------------------------------------------ Firecamp */

function firecampRequest(request: JsonRecord) {
  const url = request.url;
  const urlRecord = asRecord(url);
  const auth = asRecord(request.auth);
  const authType = asString(auth.type);
  const authValue = auth.value;
  return {
    name: asString(request.name ?? asRecord(request.__meta).name),
    method: asString(request.method, "GET"),
    url: typeof url === "string" ? url : asString(urlRecord.raw),
    queryParams: rawParams(urlRecord.queryParams),
    headers: rawParams(request.headers),
    auth: authFrom(authType, authReader(authValue, auth)),
    body: bodyText(request.body),
  };
}

/** Firecamp collection export (`__meta.fOrders/rOrders`, `__ref.folderId`). */
export const firecampParser: FormatParser = {
  id: "firecamp",
  detect: ({ data }) => isRecord(data) && Array.isArray(data.requests) && Array.isArray(data.folders) &&
    (isRecord(data.__ref) || isRecord(data.__meta) || isRecord(data.collection) ||
      records(data.requests).some((request) => isRecord(request.__ref))),
  parse: ({ data, file }) => {
    const root = asRecord(data);
    const collection = isRecord(root.collection) ? root.collection : root;
    const builder = new BundleBuilder("firecamp", asString(collection.name) || fileBaseName(file.name));
    const folders = records(root.folders);
    const requests = records(root.requests);
    const idOf = (item: JsonRecord) => asString(asRecord(item.__ref).id ?? item._id ?? item.id);
    const parentOf = (item: JsonRecord) => asString(asRecord(item.__ref).folderId ?? asRecord(item._meta).fId ?? item.folderId);
    const ordered = <T extends JsonRecord>(items: T[], orderIds: unknown) => {
      const ids = Array.isArray(orderIds) ? orderIds.map((id) => asString(id)) : [];
      const position = (item: T) => {
        const index = ids.indexOf(idOf(item));
        return index < 0 ? Number.MAX_SAFE_INTEGER : index;
      };
      return sortBy(items, position);
    };
    const visit = (parentId: string, meta: JsonRecord, folderId: string | null) => {
      for (const folder of ordered(folders.filter((item) => parentOf(item) === parentId), meta.fOrders)) {
        visit(idOf(folder), asRecord(folder.__meta), builder.addFolder(asString(folder.name), folderId));
      }
      for (const request of ordered(requests.filter((item) => parentOf(item) === parentId), meta.rOrders)) {
        builder.addRequest(firecampRequest(request), folderId);
      }
    };
    const folderIds = new Set(folders.map(idOf));
    visit("", asRecord(collection.__meta), null);
    // Items whose parent is missing from the export are kept at the root.
    for (const request of requests.filter((item) => parentOf(item) && !folderIds.has(parentOf(item)))) {
      builder.addRequest(firecampRequest(request), null);
    }
    const variables = firecampVariables(collection.variables);
    if (variables.length) builder.addEnvironment(`${builder.bundle.name} (variáveis da coleção)`, variables);
    for (const environment of records(root.environments)) {
      builder.addEnvironment(asString(environment.name), firecampVariables(environment.variables));
    }
    return [builder.bundle];
  },
};

function firecampVariables(value: unknown): RawParam[] {
  if (Array.isArray(value)) {
    return records(value).map((variable) => ({
      key: asString(variable.key ?? variable.name),
      value: asString(variable.value ?? variable.initialValue),
      enabled: variable.disabled !== true,
    }));
  }
  return rawParams(value);
}

/** Firecamp environment export (`{ name, variables, __ref }`). */
export const firecampEnvironmentParser: FormatParser = {
  id: "firecamp",
  detect: ({ data }) => {
    const list = Array.isArray(data) ? records(data) : isRecord(data) ? [data] : [];
    return list.length > 0 && list.every((item) => typeof item.name === "string" && "variables" in item &&
      (isRecord(item.__ref) || isRecord(item.__meta)) && !Array.isArray(item.requests));
  },
  parse: ({ data, file }) => {
    const builder = new BundleBuilder("firecamp", fileBaseName(file.name));
    for (const environment of Array.isArray(data) ? records(data) : [asRecord(data)]) {
      builder.addEnvironment(asString(environment.name), firecampVariables(environment.variables));
    }
    return [builder.bundle];
  },
};

/* ---------------------------------------------------------------- Hoppscotch */

function hoppscotchAuth(value: unknown) {
  const auth = asRecord(value);
  if (auth.authActive === false) return { type: "none" as const };
  const type = asString(auth.authType);
  const read = authReader(auth);
  if (type === "api-key") {
    return {
      type: "apiKey" as const,
      apiKeyKey: read("key"),
      apiKeyValue: read("value"),
      apiKeyAddTo: asString(auth.addTo).toLowerCase().includes("query") ? "query" as const : "header" as const,
    };
  }
  return authFrom(type, read);
}

const isHoppscotchInherit = (value: unknown) => !isRecord(value) || asString(value.authType) === "inherit";

/** Requests and folders with `authType: "inherit"` use the auth of the closest parent collection. */
function addHoppscotchCollection(
  builder: BundleBuilder,
  collection: JsonRecord,
  folderId: string | null,
  parentAuth?: AuthConfig,
) {
  const auth = isHoppscotchInherit(collection.auth) ? parentAuth : hoppscotchAuth(collection.auth);
  for (const folder of records(collection.folders)) {
    addHoppscotchCollection(builder, folder, builder.addFolder(asString(folder.name), folderId), auth);
  }
  for (const request of records(collection.requests)) {
    builder.addRequest({
      name: asString(request.name),
      method: asString(request.method, "GET"),
      url: asString(request.endpoint ?? request.url),
      queryParams: rawParams(request.params),
      headers: rawParams(request.headers),
      auth: isHoppscotchInherit(request.auth) ? auth : hoppscotchAuth(request.auth),
      body: bodyText(asRecord(request.body).body ?? request.body),
      scripts: { dialect: "hoppscotch", preRequest: asString(request.preRequestScript), test: asString(request.testScript) },
      description: asString(request.description),
    }, folderId);
  }
}

function isHoppscotchCollection(value: unknown): value is JsonRecord {
  return isRecord(value) && Array.isArray(value.folders) && Array.isArray(value.requests) &&
    !("__ref" in value) && !isRecord(value.collection) &&
    ("v" in value || records(value.requests).some((request) => "endpoint" in request));
}

function hoppscotchVariables(value: unknown): RawParam[] {
  return records(value).map((variable) => ({
    key: asString(variable.key),
    value: asString(variable.currentValue || variable.value || variable.initialValue),
    enabled: true,
    ...(variable.secret === true ? { secret: true } : {}),
  }));
}

function isHoppscotchEnvironment(value: unknown): value is JsonRecord {
  return isRecord(value) && typeof value.name === "string" && Array.isArray(value.variables) &&
    !Array.isArray(value.requests) && !Array.isArray(value.folders) &&
    !("__ref" in value) && records(value.variables).every((variable) => "key" in variable &&
      ("initialValue" in variable || "currentValue" in variable || "value" in variable));
}

/** Hoppscotch collections (single or array) and environments (single or array). */
export const hoppscotchParser: FormatParser = {
  id: "hoppscotch",
  detect: ({ data }) => {
    const list = Array.isArray(data) ? data : [data];
    return list.length > 0 && (list.every(isHoppscotchCollection) || list.every(isHoppscotchEnvironment));
  },
  parse: ({ data, file }) => {
    const list = Array.isArray(data) ? records(data) : [asRecord(data)];
    if (list.every((item) => isHoppscotchEnvironment(item))) {
      const builder = new BundleBuilder("hoppscotch", fileBaseName(file.name), "hoppscotch");
      for (const environment of list) builder.addEnvironment(asString(environment.name), hoppscotchVariables(environment.variables));
      return [builder.bundle];
    }
    return list.map((collection): ImportedBundle => {
      const builder = new BundleBuilder("hoppscotch", asString(collection.name) || fileBaseName(file.name), "hoppscotch");
      addHoppscotchCollection(builder, collection, null);
      const variables = hoppscotchVariables(collection.variables);
      if (variables.length) builder.addEnvironment(`${builder.bundle.name} (variáveis da coleção)`, variables);
      return builder.bundle;
    });
  },
};

/* ------------------------------------------------------------- Thunder Client */

function thunderRequests(builder: BundleBuilder, collection: JsonRecord, requests: JsonRecord[], folders: JsonRecord[]) {
  const collectionId = asString(collection._id);
  const inCollection = (item: JsonRecord) => !item.colId || !collectionId || asString(item.colId) === collectionId;
  const visit = (containerId: string, folderId: string | null) => {
    const children = [
      ...folders.filter((item) => inCollection(item) && asString(item.containerId) === containerId).map((item) => ({ folder: true, item })),
      ...requests.filter((item) => inCollection(item) && asString(item.containerId) === containerId).map((item) => ({ folder: false, item })),
    ];
    for (const { folder, item } of sortBy(children, (child) => asNumber(child.item.sortNum))) {
      if (folder) {
        visit(asString(item._id), builder.addFolder(asString(item.name), folderId));
        continue;
      }
      const auth = asRecord(item.auth);
      const type = asString(auth.type);
      const body = asRecord(item.body);
      builder.addRequest({
        name: asString(item.name),
        method: asString(item.method, "GET"),
        url: asString(item.url),
        queryParams: rawParams(records(item.params).filter((param) => param.isPath !== true)),
        headers: rawParams(item.headers),
        auth: authFrom(type, authReader(auth[type], auth)),
        body: asString(body.raw) || bodyText(body),
      }, folderId);
    }
  };
  visit("", null);
}

/** Thunder Client collection, environment and full data exports. */
export const thunderClientParser: FormatParser = {
  id: "thunder-client",
  detect: ({ data }) => isRecord(data) && (
    /thunder/i.test(asString(data.client)) ||
    (typeof data.collectionName === "string" && Array.isArray(data.requests)) ||
    (typeof data.environmentName === "string" && Array.isArray(data.variables))
  ),
  parse: ({ data, file }) => {
    const root = asRecord(data);
    const builder = new BundleBuilder("thunder-client", asString(root.collectionName ?? root.environmentName) || fileBaseName(file.name));
    if (Array.isArray(root.requests)) thunderRequests(builder, asRecord(root.collection ?? root), records(root.requests), records(root.folders));
    const environments = typeof root.environmentName === "string" ? [root] : records(root.environments);
    for (const environment of environments) {
      builder.addEnvironment(asString(environment.environmentName ?? environment.name), rawParams(environment.variables ?? environment.data));
    }
    return [builder.bundle];
  },
};

/* -------------------------------------------------------- Advanced REST Client */

function headerLines(value: unknown): RawParam[] {
  if (typeof value !== "string") return rawParams(value);
  return value.split(/\r?\n/).flatMap((line) => {
    const separator = line.indexOf(":");
    return separator > 0 ? [{ key: line.slice(0, separator).trim(), value: line.slice(separator + 1).trim(), enabled: true }] : [];
  });
}

/** Advanced REST Client export (`kind: "ARC#AllDataExport"` and project/request exports). */
export const arcParser: FormatParser = {
  id: "advanced-rest-client",
  detect: ({ data }) => isRecord(data) && (/^ARC#/.test(asString(data.kind)) ||
    (Array.isArray(data.requests) && records(data.requests).some((request) => /^ARC#/.test(asString(request.kind))))),
  parse: ({ data, file }) => {
    const root = asRecord(data);
    const builder = new BundleBuilder("advanced-rest-client", asString(root.name) || fileBaseName(file.name));
    const requests = [...records(root.requests), ...records(root.history)];
    const byId = new Map(requests.map((request) => [asString(request._id ?? request.key), request]));
    const added = new Map<string, string>();
    const addRequest = (request: JsonRecord, folderId: string | null) => {
      const key = asString(request._id ?? request.key);
      if (key && added.has(key)) return added.get(key);
      const authorization = records(request.authorization).find((item) => item.enabled !== false);
      const item = builder.addRequest({
        name: asString(request.name),
        method: asString(request.method, "GET"),
        url: asString(request.url),
        headers: headerLines(request.headers),
        auth: authorization ? authFrom(authorization.type, authReader(authorization.config)) : undefined,
        body: asString(request.payload),
      }, folderId);
      if (item && key) added.set(key, item.id);
      return item?.id;
    };
    for (const project of sortBy(records(root.projects), (project) => asNumber(project.order))) {
      const folderId = builder.addFolder(asString(project.name), null);
      const ids = (Array.isArray(project.requests) ? project.requests : []).flatMap((id) => {
        const request = byId.get(asString(id));
        const addedId = request ? addRequest(request, folderId) : undefined;
        return addedId ? [addedId] : [];
      });
      builder.addFlow(asString(project.name), ids);
    }
    for (const request of records(root.requests)) {
      const projectIds = Array.isArray(request.projects) ? request.projects : [];
      if (!projectIds.length) addRequest(request, null);
    }
    const variables = records(root.variables);
    const environmentNames = [...new Set(variables.map((variable) => asString(variable.environment) || "default"))];
    for (const environment of records(root.environments)) {
      const name = asString(environment.name);
      if (name && !environmentNames.includes(name)) environmentNames.push(name);
    }
    for (const name of environmentNames) {
      builder.addEnvironment(name, variables
        .filter((variable) => (asString(variable.environment) || "default") === name)
        .map((variable) => ({
          key: asString(variable.variable ?? variable.name),
          value: asString(variable.value),
          enabled: variable.enabled !== false,
        })));
    }
    return [builder.bundle];
  },
};

/* -------------------------------------------------------------------- Restfox */

/** Restfox export (`exportedFrom: "Restfox-*"`, flat `collection` linked by `parentId`). */
export const restfoxParser: FormatParser = {
  id: "restfox",
  detect: ({ data }) => isRecord(data) && (/restfox/i.test(asString(data.exportedFrom)) ||
    (Array.isArray(data.collection) && records(data.collection).some((item) => item._type === "request_group" && "sortOrder" in item))),
  parse: ({ data, file }) => {
    const root = asRecord(data);
    const items = records(root.collection);
    const ids = new Set(items.map((item) => asString(item._id)));
    const builder = new BundleBuilder("restfox", fileBaseName(file.name));
    const visit = (parentId: string | null, folderId: string | null) => {
      const children = items.filter((item) => (parentId === null ? !ids.has(asString(item.parentId)) : asString(item.parentId) === parentId));
      for (const item of sortBy(children, (child) => asNumber(child.sortOrder))) {
        if (item._type === "request_group") {
          visit(asString(item._id), builder.addFolder(asString(item.name), folderId));
          for (const environment of records(item.environments)) {
            builder.addEnvironment(`${asString(item.name)} - ${asString(environment.name)}`, flattenVariables(environment.environment));
          }
        } else if (item._type === "request") {
          const auth = asRecord(item.authentication);
          builder.addRequest({
            name: asString(item.name),
            method: asString(item.method, "GET"),
            url: asString(item.url),
            queryParams: rawParams(item.parameters),
            headers: rawParams(item.headers),
            auth: auth.disabled === true ? { type: "none" } : authFrom(auth.type, authReader(auth)),
            body: bodyText(item.body),
          }, folderId);
        }
      }
    };
    visit(null, null);
    for (const environment of records(root.environments)) {
      builder.addEnvironment(asString(environment.name), flattenVariables(environment.environment ?? environment.variables));
    }
    return [builder.bundle];
  },
};

/* --------------------------------------------------------------------- HTTPie */

function httpieAuth(value: unknown): AuthConfig {
  const auth = asRecord(value);
  const credentials = asRecord(auth.credentials);
  const authType = asString(auth.type);
  return authType === "bearer"
    ? { type: "bearer", bearerToken: asString(credentials.password || credentials.token || credentials.username) }
    : authFrom(authType, authReader(credentials, auth));
}

function httpieRequest(request: JsonRecord, collectionAuth?: AuthConfig) {
  const body = asRecord(request.body);
  const type = asString(body.type);
  const authType = asString(asRecord(request.auth).type);
  let text = "";
  if (type === "text") text = asString(asRecord(body.text).value);
  else if (type === "form") text = rawParams(asRecord(body.form).fields).filter((field) => field.enabled !== false)
    .map((field) => `${field.key}=${field.value}`).join(asRecord(body.form).isMultipart ? "\n" : "&");
  else if (type === "graphql") {
    const graphql = asRecord(body.graphql);
    text = JSON.stringify({ query: asString(graphql.query), variables: asString(graphql.variables) || {} }, null, 2);
  }
  return {
    name: asString(request.name),
    method: asString(request.method, "GET"),
    url: asString(request.url),
    queryParams: rawParams(request.queryParams),
    headers: rawParams(request.headers),
    auth: authType === "inherited" ? collectionAuth : httpieAuth(request.auth),
    body: text,
  };
}

/** Requests with `auth.type: "inherited"` use the auth configured on their collection. */
function addHttpieCollection(builder: BundleBuilder, collection: JsonRecord, folderId: string | null) {
  const auth = httpieAuth(collection.auth);
  for (const request of records(collection.requests)) builder.addRequest(httpieRequest(request, auth), folderId);
}

/** HTTPie Desktop/Web export (`meta.format: "httpie"`, `entry`). */
export const httpieParser: FormatParser = {
  id: "httpie",
  detect: ({ data }) => isRecord(data) && asString(asRecord(data.meta).format) === "httpie" && isRecord(data.entry),
  parse: ({ data, file }) => {
    const root = asRecord(data);
    const entry = asRecord(root.entry);
    const contentType = asString(asRecord(root.meta).contentType);
    const builder = new BundleBuilder("httpie", asString(entry.name) || fileBaseName(file.name));
    if (contentType === "request") {
      builder.addRequest(httpieRequest(entry), null);
    } else if (Array.isArray(entry.collections)) {
      for (const collection of records(entry.collections)) {
        addHttpieCollection(builder, collection, builder.addFolder(asString(collection.name), null));
      }
    } else {
      addHttpieCollection(builder, entry, null);
    }
    for (const environment of records(entry.environments)) {
      builder.addEnvironment(asString(environment.name), rawParams(environment.variables));
    }
    return [builder.bundle];
  },
};

/* ------------------------------------------------------------------- API Dash */

/** API Dash environment model (`{ id, name, values: [{ key, value, type: "variable" | "secret", enabled }] }`). */
export const apiDashEnvironmentParser: FormatParser = {
  id: "api-dash",
  detect: ({ data }) => {
    const list = Array.isArray(data) ? records(data) : isRecord(data) && Array.isArray(data.environments) ? records(data.environments) : isRecord(data) ? [data] : [];
    return list.length > 0 && list.every((item) => typeof item.name === "string" && Array.isArray(item.values) &&
      !("_postman_variable_scope" in item) &&
      records(item.values).every((value) => ["variable", "secret"].includes(asString(value.type))));
  },
  parse: ({ data, file }) => {
    const list = Array.isArray(data) ? records(data) : Array.isArray(asRecord(data).environments) ? records(asRecord(data).environments) : [asRecord(data)];
    const builder = new BundleBuilder("api-dash", fileBaseName(file.name));
    for (const environment of list) builder.addEnvironment(asString(environment.name), rawParams(environment.values));
    return [builder.bundle];
  },
};
