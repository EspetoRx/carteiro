import { stringify as stringifyYaml } from "yaml";
import type { AuthConfig } from "../../../types/requests/http";
import type { Folder } from "../../../types/workspaces/workspace";
import { afterResponseScript, exportScript } from "./scripts";
import type { ExternalExportModel, ExternalExportRequest } from "./types";

const json = (value: unknown) => JSON.stringify(value, null, 2);
const enabled = <T extends { enabled: boolean }>(items: T[]) => items.filter((item) => item.enabled);
const toObject = (items: Array<{ key: string; value: string; enabled: boolean }>) =>
  Object.fromEntries(items.filter((item) => item.enabled).map(({ key, value }) => [key, value]));
const authParameters = (auth: AuthConfig): Record<string, string> => {
  switch (auth.type) {
    case "bearer": return { token: auth.bearerToken ?? "" };
    case "basic": return { username: auth.basicUsername ?? "", password: auth.basicPassword ?? "" };
    case "apiKey": return { key: auth.apiKeyKey ?? "", value: auth.apiKeyValue ?? "", addTo: auth.apiKeyAddTo ?? "header" };
    case "digest": return { username: auth.digestUsername ?? "", password: auth.digestPassword ?? "" };
    case "oauth2": return { accessToken: auth.oauth2Token ?? "" };
    case "ntlm": return {
      username: auth.ntlmUsername ?? "",
      password: auth.ntlmPassword ?? "",
      domain: auth.ntlmDomain ?? "",
      workstation: auth.ntlmWorkstation ?? "",
    };
    case "awsSignature": return {
      accessKey: auth.awsAccessKeyId ?? "",
      secretKey: auth.awsSecretAccessKey ?? "",
      sessionToken: auth.awsSessionToken ?? "",
      region: auth.awsRegion ?? "",
      service: auth.awsService ?? "",
    };
    case "oauth1": return {
      consumerKey: auth.oauth1ConsumerKey ?? "",
      consumerSecret: auth.oauth1ConsumerSecret ?? "",
      token: auth.oauth1Token ?? "",
      tokenSecret: auth.oauth1TokenSecret ?? "",
      signatureMethod: auth.oauth1SignatureMethod ?? "HMAC-SHA1",
    };
    case "hawk": return {
      authId: auth.hawkId ?? "",
      authKey: auth.hawkKey ?? "",
      algorithm: auth.hawkAlgorithm ?? "sha256",
      ext: auth.hawkExt ?? "",
    };
    case "edgegrid": return {
      accessToken: auth.edgegridAccessToken ?? "",
      clientToken: auth.edgegridClientToken ?? "",
      clientSecret: auth.edgegridClientSecret ?? "",
    };
    case "jwtBearer": return { token: auth.jwtToken ?? "" };
    default: return {};
  }
};
/** Postman-style `[{ key, value, type }]` list of the auth parameters. */
const authList = (auth: AuthConfig) =>
  Object.entries(authParameters(auth)).map(([key, value]) => ({ key, value, type: "string" }));
const withAuthHeader = (request: ExternalExportRequest) => {
  const headers = request.headers.map((header) => ({ ...header }));
  const auth = request.auth;
  const add = (value: string) => {
    if (value && !headers.some((item) => item.key.toLowerCase() === "authorization")) {
      headers.push({ key: "Authorization", value, enabled: true });
    }
  };
  if (auth.type === "bearer") add("Bearer " + (auth.bearerToken ?? ""));
  if (auth.type === "basic") add(`Basic ${btoa(`${auth.basicUsername ?? ""}:${auth.basicPassword ?? ""}`)}`);
  if (auth.type === "oauth2") add(`Bearer ${auth.oauth2Token ?? ""}`);
  if (auth.type === "apiKey" && auth.apiKeyAddTo !== "query") {
    const key = auth.apiKeyKey ?? "";
    if (key && !headers.some((item) => item.key.toLowerCase() === key.toLowerCase())) {
      headers.push({ key, value: auth.apiKeyValue ?? "", enabled: true });
    }
  }
  return headers;
};
const withAuthQuery = (request: ExternalExportRequest) => {
  const query = request.queryParams.map((item) => ({ ...item }));
  const auth = request.auth;
  if (auth.type === "apiKey" && auth.apiKeyAddTo === "query" && auth.apiKeyKey) {
    if (!query.some((item) => item.key === auth.apiKeyKey)) {
      query.push({ key: auth.apiKeyKey, value: auth.apiKeyValue ?? "", enabled: true });
    }
  }
  return query;
};

function requestTree(model: ExternalExportModel) {
  type Node = { id: string; name: string; folders: Node[]; requests: ExternalExportRequest[] };
  const root: Node = { id: "", name: model.name, folders: [], requests: [] };
  const nodes = new Map<string, Node>([["", root]]);
  const orderedFolders = [...model.folders].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  let pending = orderedFolders;
  while (pending.length) {
    let added = 0;
    pending = pending.filter((folder) => {
      const parentId = folder.parentId ?? "";
      const parent = parentId ? nodes.get(parentId) : root;
      if (!parent && orderedFolders.some((item) => item.id === parentId)) return true;
      const node: Node = { id: folder.id, name: folder.name, folders: [], requests: [] };
      (parent ?? root).folders.push(node);
      nodes.set(folder.id, node);
      added += 1;
      return false;
    });
    if (!added) {
      for (const folder of pending) {
        const node: Node = { id: folder.id, name: folder.name, folders: [], requests: [] };
        root.folders.push(node);
        nodes.set(folder.id, node);
      }
      break;
    }
  }
  for (const request of model.requests) (nodes.get(request.folderId ?? "") ?? root).requests.push(request);
  const sort = (node: Node) => {
    node.folders.forEach(sort);
    node.requests.sort((a, b) => a.order - b.order);
  };
  sort(root);
  return root;
}

function postmanAuth(auth: AuthConfig) {
  switch (auth.type) {
    case "bearer": return { type: "bearer", bearer: [{ key: "token", value: auth.bearerToken ?? "", type: "string" }] };
    case "basic": return { type: "basic", basic: [
      { key: "username", value: auth.basicUsername ?? "", type: "string" },
      { key: "password", value: auth.basicPassword ?? "", type: "string" },
    ] };
    case "apiKey": return { type: "apikey", apikey: [
      { key: "key", value: auth.apiKeyKey ?? "", type: "string" },
      { key: "value", value: auth.apiKeyValue ?? "", type: "string" },
      { key: "in", value: auth.apiKeyAddTo === "query" ? "query" : "header", type: "string" },
    ] };
    case "digest": return { type: "digest", digest: [
      { key: "username", value: auth.digestUsername ?? "", type: "string" },
      { key: "password", value: auth.digestPassword ?? "", type: "string" },
    ] };
    case "oauth2": return { type: "oauth2", oauth2: [
      { key: "accessToken", value: auth.oauth2Token ?? "", type: "string" },
    ] };
    case "ntlm": return { type: "ntlm", ntlm: [
      { key: "username", value: auth.ntlmUsername ?? "", type: "string" },
      { key: "password", value: auth.ntlmPassword ?? "", type: "string" },
      { key: "domain", value: auth.ntlmDomain ?? "", type: "string" },
      { key: "workstation", value: auth.ntlmWorkstation ?? "", type: "string" },
    ] };
    case "awsSignature": return { type: "awsv4", awsv4: [
      { key: "accessKey", value: auth.awsAccessKeyId ?? "", type: "string" },
      { key: "secretKey", value: auth.awsSecretAccessKey ?? "", type: "string" },
      { key: "sessionToken", value: auth.awsSessionToken ?? "", type: "string" },
      { key: "region", value: auth.awsRegion ?? "", type: "string" },
      { key: "service", value: auth.awsService ?? "", type: "string" },
    ] };
    case "oauth1": return { type: "oauth1", oauth1: authList(auth) };
    case "hawk": return { type: "hawk", hawk: authList(auth) };
    case "edgegrid": return { type: "edgegrid", edgegrid: authList(auth) };
    // Postman's "jwt" type signs a new token; a ready JWT is sent as a bearer token.
    case "jwtBearer": return { type: "bearer", bearer: [{ key: "token", value: auth.jwtToken ?? "", type: "string" }] };
    default: return { type: "noauth" };
  }
}

function postmanRequest(request: ExternalExportRequest) {
  let url: URL | undefined;
  try {
    url = new URL(request.url);
  } catch {
    url = undefined;
  }
  const queryParams = withAuthQuery(request);
  if (url) {
    const known = new Set(queryParams.map((item) => item.key));
    for (const [key, value] of url.searchParams) if (!known.has(key)) {
      queryParams.push({ key, value, enabled: true });
    }
  }
  const protocol = url?.protocol.replace(/:$/, "");
  const host = url?.hostname.split(".").filter(Boolean) ?? [];
  const path = url?.pathname.split("/").filter(Boolean) ?? [];
  const port = url?.port;
  const rawUrl = request.url || "";
  return {
    method: request.method,
    header: request.headers.map(({ key, value, enabled: isEnabled }) => ({ key, value, disabled: !isEnabled })),
    url: {
      raw: rawUrl,
      ...(protocol ? { protocol } : {}),
      host,
      ...(port ? { port } : {}),
      path,
      query: queryParams.map(({ key, value, enabled: isEnabled }) => ({ key, value, disabled: !isEnabled })),
    },
    auth: postmanAuth(request.auth),
    ...(request.body ? { body: { mode: "raw", raw: request.body } } : {}),
  };
}

function postmanEvents(request: ExternalExportRequest) {
  const event = (listen: string, script: string) => ({ listen, script: { type: "text/javascript", exec: script.split("\n") } });
  const preRequest = exportScript(request.preRequestScript, "postman");
  const test = afterResponseScript(request, "postman");
  return [
    ...(preRequest ? [event("prerequest", preRequest)] : []),
    ...(test ? [event("test", test)] : []),
  ];
}

function postmanItems(model: ExternalExportModel) {
  const tree = requestTree(model);
  const items = (node: typeof tree): unknown[] => [
    ...node.folders.map((folder) => ({ name: folder.name, item: items(folder) })),
    ...node.requests.map((request) => {
      const event = postmanEvents(request);
      return { name: request.name, ...(event.length ? { event } : {}), request: postmanRequest(request) };
    }),
  ];
  return items(tree);
}

function postmanCollection(model: ExternalExportModel) {
  return {
    info: {
      _postman_id: "00000000-0000-4000-8000-000000000001",
      name: model.name,
      schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    },
    item: postmanItems(model),
    variable: [],
  };
}

function postmanEnvironment(environment: ExternalExportModel["environments"][number]) {
  return {
    id: `env-${slug(environment.name)}`,
    name: environment.name,
    values: environment.variables.map((item) => ({
      key: item.key,
      value: item.value,
      enabled: item.enabled,
      type: item.show === false ? "secret" : "default",
    })),
    _postman_variable_scope: "environment",
  };
}

function insomniaAuth(auth: AuthConfig) {
  if (auth.type === "bearer") return { type: "bearer", token: auth.bearerToken ?? "" };
  if (auth.type === "basic") return {
    type: "basic",
    username: auth.basicUsername ?? "",
    password: auth.basicPassword ?? "",
  };
  if (auth.type === "apiKey") return {
    type: "apikey",
    key: auth.apiKeyKey ?? "",
    value: auth.apiKeyValue ?? "",
    addTo: auth.apiKeyAddTo ?? "header",
  };
  if (auth.type === "digest") return { type: "digest", username: auth.digestUsername ?? "", password: auth.digestPassword ?? "" };
  if (auth.type === "oauth2") return { type: "oauth2", accessToken: auth.oauth2Token ?? "" };
  if (auth.type === "ntlm") return {
    type: "ntlm",
    username: auth.ntlmUsername ?? "",
    password: auth.ntlmPassword ?? "",
    domain: auth.ntlmDomain ?? "",
    workstation: auth.ntlmWorkstation ?? "",
  };
  if (auth.type === "awsSignature") return {
    type: "awsv4",
    accessKey: auth.awsAccessKeyId ?? "",
    secretKey: auth.awsSecretAccessKey ?? "",
    sessionToken: auth.awsSessionToken ?? "",
    region: auth.awsRegion ?? "",
    service: auth.awsService ?? "",
  };
  if (auth.type === "oauth1") return {
    type: "oauth1",
    consumerKey: auth.oauth1ConsumerKey ?? "",
    consumerSecret: auth.oauth1ConsumerSecret ?? "",
    tokenKey: auth.oauth1Token ?? "",
    tokenSecret: auth.oauth1TokenSecret ?? "",
    signatureMethod: auth.oauth1SignatureMethod ?? "HMAC-SHA1",
  };
  if (auth.type === "hawk") return {
    type: "hawk",
    id: auth.hawkId ?? "",
    key: auth.hawkKey ?? "",
    algorithm: auth.hawkAlgorithm ?? "sha256",
    ext: auth.hawkExt ?? "",
  };
  if (auth.type === "jwtBearer") return { type: "bearer", token: auth.jwtToken ?? "" };
  return { type: "none" };
}

function insomniaDocument(model: ExternalExportModel) {
  const workspaceId = "wrk_export";
  const resources: Record<string, unknown>[] = [{
    _id: workspaceId,
    _type: "workspace",
    name: model.name,
    description: "",
    scope: "collection",
  }];
  const folderIds = new Map<string, string>();
  const requestIds = new Map<string, string>();
  const tree = requestTree(model);
  const addItems = (node: typeof tree, parentId: string) => {
    for (const folder of node.folders) {
      const id = `fld_${folder.id}`;
      folderIds.set(folder.id, id);
      resources.push({
        _id: id,
        _type: "request_group",
        parentId,
        name: folder.name,
        description: "",
        environment: {},
        metaSortKey: resources.length,
      });
      addItems(folder, id);
    }
    for (const request of node.requests) {
      const id = `req_${request.id}`;
      requestIds.set(request.id, id);
      resources.push({
        _id: id,
        _type: "request",
        parentId,
        name: request.name,
        method: request.method,
        url: request.url,
        headers: request.headers.map(({ key, value, enabled: isEnabled }) => ({ name: key, value, disabled: !isEnabled })),
        parameters: request.queryParams.map(({ key, value, enabled: isEnabled }) => ({ name: key, value, disabled: !isEnabled })),
        authentication: insomniaAuth(request.auth),
        body: { mimeType: "text/plain", text: request.body },
        preRequestScript: exportScript(request.preRequestScript, "insomnia"),
        afterResponseScript: afterResponseScript(request, "insomnia"),
        metaSortKey: resources.length,
      });
    }
  };
  addItems(tree, workspaceId);
  for (const environment of model.environments) {
    resources.push({
      _id: `env_${slug(environment.name)}`,
      _type: "environment",
      parentId: workspaceId,
      name: environment.name,
      data: toObject(environment.variables),
      metaSortKey: resources.length,
    });
  }
  return { _type: "export", __export_format: 4, __export_date: "2020-01-01T00:00:00.000Z", __export_source: "carteiro", resources };
}

function openCollection(model: ExternalExportModel) {
  const tree = requestTree(model);
  const requestItem = (request: ExternalExportRequest) => {
    const auth = request.auth.type === "none"
      ? { type: "none" }
      : { type: request.auth.type, ...authParameters(request.auth) };
    const scripts = [
      { type: "before-request", code: exportScript(request.preRequestScript, "bruno") },
      { type: "after-response", code: exportScript(request.postRequestScript, "bruno") },
      { type: "tests", code: exportScript(request.testScript, "bruno") },
    ].filter((script) => script.code);
    return {
      info: { type: "http", name: request.name },
      http: {
        method: request.method,
        url: request.url,
        urlParameters: request.queryParams.map(({ key, value, enabled: isEnabled }) => ({ name: key, value, enabled: isEnabled })),
        params: request.queryParams.map((item) => ({ type: "query", name: item.key, value: item.value, disabled: !item.enabled })),
        headers: request.headers.map((item) => ({ name: item.key, value: item.value, disabled: !item.enabled })),
        auth,
        body: { type: "text", data: request.body },
      },
      ...(scripts.length ? { runtime: { scripts } } : {}),
    };
  };
  const items = (node: typeof tree): unknown[] => [
    ...node.folders.map((folder) => ({
      info: { type: "folder", name: folder.name },
      items: items(folder),
    })),
    ...node.requests.map(requestItem),
  ];
  return {
    opencollection: "1.0.0",
    info: { name: model.name, version: "1.0.0", type: "collection" },
    items: items(tree),
    config: {
      environments: model.environments.map((environment) => ({
        name: environment.name,
        // OpenCollection secret variables carry no value, like Bruno's own `vars:secret`.
        variables: environment.variables.map((item) => item.show === false
          ? { name: item.key, secret: true, disabled: !item.enabled }
          : { name: item.key, value: { data: item.value }, disabled: !item.enabled }),
      })),
    },
  };
}

function hoppscotchRequest(request: ExternalExportRequest) {
  const auth = request.auth.type === "bearer"
    ? { authType: "bearer", authActive: true, token: request.auth.bearerToken ?? "" }
    : request.auth.type === "basic"
      ? { authType: "basic", authActive: true, username: request.auth.basicUsername ?? "", password: request.auth.basicPassword ?? "" }
      : request.auth.type === "apiKey"
        ? { authType: "api-key", authActive: true, key: request.auth.apiKeyKey ?? "", value: request.auth.apiKeyValue ?? "", addTo: request.auth.apiKeyAddTo }
      : request.auth.type === "none"
        ? { authType: "none", authActive: false }
        : { authType: request.auth.type, authActive: true, ...authParameters(request.auth) };
  return {
    name: request.name,
    method: request.method,
    endpoint: request.url,
    params: request.queryParams.map(({ key, value, enabled: isEnabled }) => ({ key, value, enabled: isEnabled })),
    headers: request.headers.map(({ key, value, enabled: isEnabled }) => ({ key, value, enabled: isEnabled })),
    auth,
    body: { body: request.body },
    preRequestScript: exportScript(request.preRequestScript, "hoppscotch"),
    testScript: afterResponseScript(request, "hoppscotch"),
  };
}

function hoppscotchCollection(model: ExternalExportModel) {
  const tree = requestTree(model);
  type HoppscotchNode = { name: string; folders: HoppscotchNode[]; requests: ReturnType<typeof hoppscotchRequest>[] };
  const collections = (node: typeof tree): HoppscotchNode => ({
    name: node.name,
    folders: node.folders.map(collections),
    requests: node.requests.map(hoppscotchRequest),
  });
  return { v: 2, name: model.name, folders: collections(tree).folders, requests: collections(tree).requests };
}

function firecampDocument(model: ExternalExportModel) {
  const tree = requestTree(model);
  const folders: Record<string, unknown>[] = [];
  const requests: Record<string, unknown>[] = [];
  const folderOrders = new Map<string, { folders: string[]; requests: string[] }>();
  const visit = (node: typeof tree, parent: string) => {
    const order = folderOrders.get(parent) ?? { folders: [], requests: [] };
    for (const folder of node.folders) {
      const id = `folder-${folder.id}`;
      order.folders.push(id);
      folders.push({ _id: id, name: folder.name, __ref: { id, folderId: parent || null }, __meta: { fOrders: [], rOrders: [] } });
      folderOrders.set(id, { folders: [], requests: [] });
      visit(folder, id);
    }
    for (const request of node.requests) {
      const id = `request-${request.id}`;
      order.requests.push(id);
      requests.push({
        _id: id,
        name: request.name,
        method: request.method,
        url: { raw: request.url, queryParams: request.queryParams.map(({ key, value }) => ({ key, value })) },
        headers: request.headers.map(({ key, value, enabled: isEnabled }) => ({ key, value, disabled: !isEnabled })),
        auth: { type: request.auth.type, value: request.auth.type === "bearer" ? { token: request.auth.bearerToken } : request.auth },
        body: request.body,
        __ref: { id, folderId: parent || "" },
      });
    }
    folderOrders.set(parent, order);
  };
  visit(tree, "");
  for (const folder of folders) {
    const orders = folderOrders.get(String(folder._id));
    folder.__meta = { fOrders: orders?.folders ?? [], rOrders: orders?.requests ?? [] };
  }
  const rootOrder = folderOrders.get("");
  return {
    collection: { name: model.name, __meta: { fOrders: rootOrder?.folders ?? [], rOrders: rootOrder?.requests ?? [] } },
    folders,
    requests,
    environments: model.environments.map((environment) => ({
      name: environment.name,
      variables: environment.variables.map(({ key, value, enabled: isEnabled }) => ({ key, value, disabled: !isEnabled })),
      __ref: { id: `env-${slug(environment.name)}` },
    })),
  };
}

function thunderDocument(model: ExternalExportModel) {
  const tree = requestTree(model);
  const folders: Record<string, unknown>[] = [];
  const requests: Record<string, unknown>[] = [];
  const visit = (node: typeof tree, containerId: string) => {
    for (const folder of node.folders) {
      const id = `folder-${folder.id}`;
      folders.push({ _id: id, name: folder.name, containerId, sortNum: folders.length });
      visit(folder, id);
    }
    for (const request of node.requests) requests.push({
      _id: `request-${request.id}`,
      containerId,
      name: request.name,
      method: request.method,
      url: request.url,
      params: request.queryParams.map((item) => ({ name: item.key, value: item.value, enabled: item.enabled })),
      headers: request.headers.map((item) => ({ name: item.key, value: item.value, enabled: item.enabled })),
      auth: thunderAuth(request.auth),
      body: { type: "text", raw: request.body },
      sortNum: requests.length,
    });
  };
  visit(tree, "");
  return {
    client: "Thunder Client",
    collectionName: model.name,
    collection: { _id: "collection-1" },
    folders,
    requests,
    environments: model.environments.map((environment) => ({
      environmentName: environment.name,
      variables: environment.variables.map(({ key, value, enabled: isEnabled }) => ({ name: key, value, enabled: isEnabled })),
    })),
  };
}

function thunderAuth(auth: AuthConfig) {
  if (auth.type === "bearer") return { type: "bearer", bearer: auth.bearerToken ?? "" };
  if (auth.type === "basic") return { type: "basic", basic: { username: auth.basicUsername ?? "", password: auth.basicPassword ?? "" } };
  if (auth.type === "apiKey") return { type: "apikey", apikey: { key: auth.apiKeyKey ?? "", value: auth.apiKeyValue ?? "", addTo: auth.apiKeyAddTo } };
  return auth.type === "none" ? { type: "none" } : { type: auth.type, [auth.type]: authParameters(auth) };
}

function apiDashEnvironment(environment: ExternalExportModel["environments"][number]) {
  return {
    id: `env-${slug(environment.name)}`,
    name: environment.name,
    values: environment.variables.map(({ key, value, enabled: isEnabled, show }) => ({
      key, value, enabled: isEnabled, type: show === false ? "secret" : "variable",
    })),
  };
}

function harDocument(model: ExternalExportModel) {
  const tree = requestTree(model);
  const pages: Array<{ id: string; title: string }> = [];
  const folderIds = new Map<string, string>();
  const parentPage = (folderId: string | null): string | undefined => {
    if (!folderId) return undefined;
    if (!folderIds.has(folderId)) {
      const folder = model.folders.find((item) => item.id === folderId);
      if (!folder) return undefined;
      const id = `page-${folder.id}`;
      folderIds.set(folderId, id);
      pages.push({ id, title: folder.name });
    }
    return folderIds.get(folderId);
  };
  const entries = model.requests.map((request) => {
    const headers = withAuthHeader(request);
    const url = new URL(request.url || "http://localhost");
    const requestQuery = withAuthQuery(request);
    const query = requestQuery.length
      ? requestQuery
      : [...url.searchParams.entries()].map(([key, value]) => ({ key, value, enabled: true }));
    return {
      ...(parentPage(request.folderId) ? { pageref: parentPage(request.folderId) } : {}),
      comment: request.name,
      request: {
        method: request.method,
        url: request.url,
        headers: headers.map(({ key, value }) => ({ name: key, value })),
        queryString: enabled(query).map(({ key, value }) => ({ name: key, value })),
        ...(request.body ? { postData: { mimeType: "text/plain", text: request.body } } : {}),
      },
      response: {},
    };
  });
  return {
    log: {
      version: "1.2",
      creator: { name: "API Dash", version: "1.0" },
      pages,
      entries,
    },
  };
}

function restfoxDocument(model: ExternalExportModel) {
  const items: Record<string, unknown>[] = [];
  const tree = requestTree(model);
  const visit = (node: typeof tree, parentId: string | null) => {
    for (const folder of node.folders) {
      const id = `folder-${folder.id}`;
      items.push({ _id: id, _type: "request_group", parentId, name: folder.name, sortOrder: items.length });
      visit(folder, id);
    }
    for (const request of node.requests) items.push({
      _id: `request-${request.id}`,
      _type: "request",
      parentId,
      name: request.name,
      method: request.method,
      url: request.url,
      parameters: request.queryParams.map(({ key, value, enabled: isEnabled }) => ({ name: key, value, disabled: !isEnabled })),
      headers: request.headers.map(({ key, value, enabled: isEnabled }) => ({ name: key, value, disabled: !isEnabled })),
      authentication: restfoxAuth(request.auth),
      body: request.body ? { type: "text", text: request.body } : {},
      sortOrder: items.length,
    });
  };
  visit(tree, null);
  return {
    exportedFrom: "Restfox-1.0",
    collection: items,
    environments: model.environments.map((environment) => ({ name: environment.name, environment: toObject(environment.variables) })),
  };
}

function restfoxAuth(auth: AuthConfig) {
  if (auth.type === "bearer") return { type: "bearer", token: auth.bearerToken ?? "" };
  if (auth.type === "basic") return { type: "basic", username: auth.basicUsername ?? "", password: auth.basicPassword ?? "" };
  if (auth.type === "apiKey") return { type: "apikey", key: auth.apiKeyKey ?? "", value: auth.apiKeyValue ?? "", addTo: auth.apiKeyAddTo };
  return auth.type === "none" ? { type: "none", disabled: true } : { type: auth.type, ...authParameters(auth) };
}

function httpieRequest(request: ExternalExportRequest) {
  const auth = request.auth.type === "bearer"
    ? { type: "bearer", credentials: { password: request.auth.bearerToken ?? "" } }
    : request.auth.type === "basic"
      ? { type: "basic", credentials: { username: request.auth.basicUsername ?? "", password: request.auth.basicPassword ?? "" } }
      : request.auth.type === "none"
        ? { type: "none", credentials: {} }
        : { type: request.auth.type, credentials: authParameters(request.auth) };
  return {
    name: request.name,
    method: request.method,
    url: request.url,
    queryParams: request.queryParams.map(({ key, value, enabled: isEnabled }) => ({ name: key, value, disabled: !isEnabled })),
    headers: request.headers.map(({ key, value, enabled: isEnabled }) => ({ name: key, value, disabled: !isEnabled })),
    auth,
    body: { type: "text", text: { value: request.body } },
  };
}

function httpieDocument(model: ExternalExportModel) {
  const tree = requestTree(model);
  const folderCollections = (node: typeof tree, parents: string[] = []): unknown[] =>
    node.folders.flatMap((folder) => [
      { name: [...parents, folder.name].join(" / "), requests: folder.requests.map(httpieRequest) },
      ...folderCollections(folder, [...parents, folder.name]),
    ]);
  const collections = folderCollections(tree);
  if (tree.requests.length) collections.unshift({ name: model.name, requests: tree.requests.map(httpieRequest) });
  const entry = {
    name: model.name,
    ...(collections.length ? { collections } : { requests: tree.requests.map(httpieRequest) }),
    environments: model.environments.map((environment) => ({ name: environment.name, variables: environment.variables.map(({ key, value }) => ({ key, value })) })),
  };
  return {
    meta: { format: "httpie", contentType: "collection" },
    entry,
  };
}

function arcDocument(model: ExternalExportModel) {
  const tree = requestTree(model);
  const requests: Record<string, unknown>[] = [];
  const urlWithQuery = (request: ExternalExportRequest) => {
    const query = enabled(withAuthQuery(request));
    if (!query.length) return request.url;
    try {
      const url = new URL(request.url);
      const existing = new Set(url.searchParams.keys());
      for (const { key, value } of query) if (!existing.has(key)) url.searchParams.append(key, value);
      return url.toString();
    } catch {
      const suffix = query.map(({ key, value }) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join("&");
      return `${request.url}${request.url.includes("?") ? "&" : "?"}${suffix}`;
    }
  };
  const makeRequest = (request: ExternalExportRequest, projectId?: string) => {
    const id = `req-${request.id}`;
    requests.push({
      kind: "ARC#Request",
      _id: id,
      name: request.name,
      method: request.method,
      url: urlWithQuery(request),
      urlParameters: request.queryParams.map(({ key, value, enabled: isEnabled }) => ({ name: key, value, enabled: isEnabled })),
      headers: request.headers.filter((item) => item.enabled).map(({ key, value }) => `${key}: ${value}`).join("\n"),
      payload: request.body,
      authorization: arcAuthorization(request.auth),
      ...(projectId ? { projects: [projectId] } : {}),
    });
    return id;
  };
  const projects: Record<string, unknown>[] = [];
  const visit = (node: typeof tree, parents: string[] = []) => {
    for (const folder of node.folders) {
      const projectId = `project-${folder.id}`;
      const ids = folder.requests.map((request) => makeRequest(request, projectId));
      projects.push({ _id: projectId, name: [...parents, folder.name].join(" / "), requests: ids, order: projects.length });
      visit(folder, [...parents, folder.name]);
    }
    for (const request of node.requests) makeRequest(request);
  };
  visit(tree);
  const variables = model.environments.flatMap((environment) => environment.variables.map((item) => ({
    variable: item.key,
    value: item.value,
    enabled: item.enabled,
    environment: environment.name,
  })));
  return { kind: "ARC#AllDataExport", name: model.name, requests, projects, variables, environments: model.environments.map(({ name }) => ({ name })) };
}

function arcAuthorization(auth: AuthConfig) {
  if (auth.type === "bearer") return [{ type: "bearer", config: { token: auth.bearerToken ?? "" } }];
  if (auth.type === "basic") return [{ type: "basic", config: { username: auth.basicUsername ?? "", password: auth.basicPassword ?? "" } }];
  if (auth.type === "apiKey") return [{ type: "apikey", config: { key: auth.apiKeyKey ?? "", value: auth.apiKeyValue ?? "", addTo: auth.apiKeyAddTo } }];
  if (auth.type !== "none") return [{ type: auth.type, config: authParameters(auth) }];
  return [];
}

function yaakDocument(model: ExternalExportModel) {
  const tree = requestTree(model);
  const workspaceId = "workspace-export";
  const folders: Record<string, unknown>[] = [];
  const httpRequests: Record<string, unknown>[] = [];
  const visit = (node: typeof tree, parentId: string) => {
    for (const folder of node.folders) {
      const id = `folder-${folder.id}`;
      folders.push({ id, workspaceId, folderId: parentId || null, name: folder.name, sortPriority: folders.length });
      visit(folder, id);
    }
    for (const request of node.requests) httpRequests.push({
      id: `request-${request.id}`,
      workspaceId,
      folderId: parentId || null,
      name: request.name,
      method: request.method,
      url: request.url,
      urlParameters: request.queryParams.map(({ key, value, enabled: isEnabled }) => ({ name: key, value, enabled: isEnabled })),
      headers: request.headers.map(({ key, value, enabled: isEnabled }) => ({ name: key, value, enabled: isEnabled })),
      authenticationType: request.auth.type,
      authentication: yaakAuth(request.auth),
      body: { text: request.body },
      sortPriority: httpRequests.length,
    });
  };
  visit(tree, "");
  const baseId = "environment-base";
  const environments = [
    {
      id: baseId,
      workspaceId,
      parentModel: "workspace",
      name: "Base Environment",
      variables: [],
      base: true,
    },
    ...model.environments.map((environment, index) => ({
      id: `environment-${index}`,
      workspaceId,
      parentModel: "environment",
      parentId: baseId,
      name: environment.name,
      variables: environment.variables.map(({ key, value }) => ({ name: key, value })),
    })),
  ];
  return {
    yaakVersion: "2024.1.0",
    yaakSchema: 4,
    resources: {
      workspaces: [{ id: workspaceId, name: model.name }],
      folders,
      httpRequests,
      environments,
    },
  };
}

function yaakAuth(auth: AuthConfig) {
  if (auth.type === "bearer") return { token: auth.bearerToken ?? "" };
  if (auth.type === "basic") return { username: auth.basicUsername ?? "", password: auth.basicPassword ?? "" };
  if (auth.type === "apiKey") return { key: auth.apiKeyKey ?? "", value: auth.apiKeyValue ?? "", addTo: auth.apiKeyAddTo };
  return auth.type === "none" ? {} : authParameters(auth);
}

function postingRequest(request: ExternalExportRequest) {
  const auth = request.auth.type === "bearer"
    ? { type: "bearer_token", bearer_token: { token: request.auth.bearerToken ?? "" } }
    : request.auth.type === "basic"
      ? { type: "basic", basic: { username: request.auth.basicUsername ?? "", password: request.auth.basicPassword ?? "" } }
      : request.auth.type === "none"
        ? { type: "none" }
        : { type: request.auth.type, [request.auth.type]: authParameters(request.auth) };
  return {
    name: request.name,
    method: request.method,
    url: request.url,
    params: request.queryParams.map(({ key, value, enabled: isEnabled }) => ({ name: key, value, enabled: isEnabled })),
    headers: request.headers.map(({ key, value, enabled: isEnabled }) => ({ name: key, value, enabled: isEnabled })),
    auth,
    body: { content: request.body },
  };
}

function soapXml(model: ExternalExportModel, flowOnly = false) {
  const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const requestXml = (request: ExternalExportRequest, step = false) => {
    const url = esc(request.url);
    const headerFragment = enabled(withAuthHeader(request))
      .map(({ key, value }) => `<entry key="${key}" value="${value}"/>`)
      .join("");
    const headers = esc(headerFragment);
    const query = enabled(withAuthQuery(request)).map(({ key, value }) => `<con:entry key="${esc(key)}" value="${esc(value)}"/>`).join("");
    const authType = request.auth.type === "basic" || request.auth.type === "digest" || request.auth.type === "ntlm"
      ? request.auth.type
      : "";
    const credentials = authType
      ? `<con:credentials><con:username>${esc(authParameters(request.auth).username ?? "")}</con:username><con:password>${esc(authParameters(request.auth).password ?? "")}</con:password><con:domain>${esc(authParameters(request.auth).domain ?? "")}</con:domain><con:selectedAuthProfile>${authType}</con:selectedAuthProfile><con:authType>${authType}</con:authType></con:credentials>`
      : "";
    if (step) return `<con:testStep type="httpRequest" name="${esc(request.name)}"><con:config method="${esc(request.method)}"><con:settings><con:setting id="http://${esc(request.name)}#request-headers">${headers}</con:setting></con:settings><con:endpoint>${url}</con:endpoint><con:request>${esc(request.body)}</con:request><con:parameters>${query}</con:parameters>${credentials}</con:config></con:testStep>`;
    return `<con:resource name="${esc(request.name)}" path=""><con:method name="${esc(request.name)}" method="${esc(request.method)}"><con:request name="${esc(request.name)}"><con:endpoint>${url}</con:endpoint><con:settings><con:setting id="http://${esc(request.name)}#request-headers">${headers}</con:setting></con:settings><con:parameters>${query}</con:parameters><con:request>${esc(request.body)}</con:request>${credentials}</con:request></con:method></con:resource>`;
  };
  const tree = requestTree(model);
  const resources = (node: typeof tree): string[] => [
    ...node.requests.map((request) => requestXml(request)),
    ...node.folders.map((folder) =>
      `<con:resource name="${esc(folder.name)}" path="">${resources(folder).join("")}</con:resource>`,
    ),
  ];
  const interfaceXml = `<con:interface name="${esc(model.name)}" type="rest"><con:endpoints><con:endpoint>${esc(model.requests[0]?.url ?? "")}</con:endpoint></con:endpoints>${resources(tree).join("")}</con:interface>`;
  const environments = model.environments.map((environment) =>
    `<con:environment name="${esc(environment.name)}"><con:properties>${environment.variables.map((item) => `<con:property><con:name>${esc(item.key)}</con:name><con:value>${esc(item.value)}</con:value></con:property>`).join("")}</con:properties></con:environment>`,
  ).join("");
  const suites = flowOnly || model.flow
    ? `<con:testSuite name="${esc(model.flow?.name ?? model.name)}"><con:testCase name="${esc(model.flow?.name ?? model.name)}">${model.requests.map((request) => requestXml(request, true)).join("")}</con:testCase></con:testSuite>`
    : "";
  return `<?xml version="1.0" encoding="UTF-8"?><con:soapui-project xmlns:con="http://eviware.com/soapui/config" name="${esc(model.name)}">${flowOnly ? "" : interfaceXml}${suites}${environments}</con:soapui-project>`;
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "environment";
}

export type ExportFormat = "postman" | "insomnia" | "bruno" | "paw" | "firecamp" | "yaak" | "api-dash" | "hoppscotch" | "httpie" | "thunder-client" | "advanced-rest-client" | "restfox" | "posting" | "soapui";

function folderPath(model: ExternalExportModel, folderId: string): string[] {
  const folders = new Map(model.folders.map((folder) => [folder.id, folder]));
  const names: string[] = [];
  let folder = folders.get(folderId);
  while (folder) {
    names.unshift(folder.name);
    folder = folder.parentId ? folders.get(folder.parentId) : undefined;
  }
  return names;
}

export function serializeFormat(format: ExportFormat, model: ExternalExportModel): { name: string; content: string }[] {
  switch (format) {
    case "postman": return [{ name: `${slug(model.name)}.postman_collection.json`, content: json(postmanCollection(model)) }];
    case "insomnia": return [{ name: `${slug(model.name)}.insomnia.json`, content: json(insomniaDocument(model)) }];
    case "bruno": return [{ name: `${slug(model.name)}.json`, content: json(openCollection(model)) }];
    case "paw": return [{ name: `${slug(model.name)}.paw`, content: pawXml(model) }];
    case "firecamp": return [{ name: `${slug(model.name)}.firecamp.json`, content: json(firecampDocument(model)) }];
    case "yaak": return [{ name: `${slug(model.name)}.yaak.json`, content: json(yaakDocument(model)) }];
    case "api-dash": return [{ name: `${slug(model.name)}.har`, content: json(harDocument(model)) }];
    case "hoppscotch": return [{ name: `${slug(model.name)}.hoppscotch.json`, content: json(hoppscotchCollection(model)) }];
    case "httpie": return [{ name: `${slug(model.name)}.httpie.json`, content: json(httpieDocument(model)) }];
    case "thunder-client": return [{ name: `${slug(model.name)}.thunder.json`, content: json(thunderDocument(model)) }];
    case "advanced-rest-client": return [{ name: `${slug(model.name)}.arc.json`, content: json(arcDocument(model)) }];
    case "restfox": return [{ name: `${slug(model.name)}.restfox.json`, content: json(restfoxDocument(model)) }];
    case "posting": return model.requests.map((request) => ({
      name: `${slug(model.name)}/${request.folderId ? `${folderPath(model, request.folderId).map((name) => name.replace(/[\\/]/g, "-")).join("/")}/` : ""}${String(request.order).padStart(4, "0")}-${slug(request.name)}.posting.yaml`,
      content: yamlPosting(postingRequest(request)),
    }));
    case "soapui": return [{ name: `${slug(model.name)}-soapui-project.xml`, content: soapXml(model, !model.requests.length) }];
  }
}

export function serializeEnvironmentFormat(format: ExportFormat, environment: ExternalExportModel["environments"][number]): { name: string; content: string } {
  const name = slug(environment.name);
  const values = environment.variables.map(({ key, value, enabled: isEnabled }) => ({ key, value, enabled: isEnabled }));
  switch (format) {
    case "postman":
      return {
        name: `${name}.postman_environment.json`,
        content: json(postmanEnvironment(environment)),
      };
    case "insomnia":
      return {
        name: `${name}.insomnia.json`,
        content: json({
          _type: "export",
          __export_format: 4,
          resources: [
            { _id: "wrk_env", _type: "workspace", name: environment.name, scope: "collection" },
            { _id: "env_base", _type: "environment", parentId: "wrk_env", name: environment.name, data: toObject(values) },
          ],
        }),
      };
    case "bruno":
      return {
        name: `${name}.environment.json`,
        content: json({ name: environment.name, variables: environment.variables.map((item) => ({
          name: item.key, value: item.value, enabled: item.enabled, secret: item.show === false,
        })) }),
      };
    case "paw":
      return { name: `${name}.paw`, content: pawXml({ name: environment.name, requests: [], folders: [], environments: [environment] }) };
    case "firecamp":
      return {
        name: `${name}.firecamp.json`,
        content: json({ name: environment.name, variables: values, __ref: { id: `env-${name}` } }),
      };
    case "yaak":
      return {
        name: `${name}.yaak.json`,
        content: json({
          yaakVersion: "2024.1.0",
          yaakSchema: 4,
          resources: {
            workspaces: [{ id: "workspace-env", name: environment.name }],
            environments: [
              { id: "environment-base", workspaceId: "workspace-env", parentModel: "workspace", name: "Base Environment", variables: [], base: true },
              { id: "environment-target", workspaceId: "workspace-env", parentModel: "environment", parentId: "environment-base", name: environment.name, variables: values.map(({ key, value }) => ({ name: key, value })) },
            ],
          },
        }),
      };
    case "api-dash":
      return { name: `${name}.api-dash-environment.json`, content: json(apiDashEnvironment(environment)) };
    case "hoppscotch":
      return {
        name: `${name}.hoppscotch.json`,
        content: json({ name: environment.name, variables: environment.variables.map(({ key, value, show }) => ({
          key, value, initialValue: value, currentValue: value, secret: show === false,
        })) }),
      };
    case "httpie":
      return {
        name: `${name}.httpie.json`,
        content: json({ meta: { format: "httpie", contentType: "collection" }, entry: {
          name: environment.name,
          requests: [],
          environments: [{ name: environment.name, variables: environment.variables.map(({ key, value, enabled: isEnabled, show }) => ({
            key, value, enabled: isEnabled, isSecret: show === false,
          })) }],
        } }),
      };
    case "thunder-client":
      return {
        name: `${name}.thunder-environment.json`,
        content: json({
          client: "Thunder Client",
          environmentName: environment.name,
          variables: environment.variables.map(({ key, value, enabled: isEnabled }) => ({ name: key, value, enabled: isEnabled })),
        }),
      };
    case "advanced-rest-client":
      return {
        name: `${name}.arc.json`,
        content: json({
          kind: "ARC#AllDataExport",
          name: environment.name,
          variables: environment.variables.map(({ key, value, enabled: isEnabled }) => ({ variable: key, value, enabled: isEnabled, environment: environment.name })),
          environments: [{ name: environment.name }],
          requests: [],
        }),
      };
    case "restfox":
      return {
        name: `${name}.restfox.json`,
        content: json({ exportedFrom: "Restfox-1.0", collection: [], environments: [{
          name: environment.name, environment: toObject(values),
        }] }),
      };
    case "posting":
      return {
        name: `.env.${environment.name.replace(/[\\/]/g, "-")}`,
        content: environment.variables.map(({ key, value, enabled: isEnabled }) => `${isEnabled ? "" : "# "}${key}=${JSON.stringify(value)}`).join("\n") + "\n",
      };
    case "soapui": {
      const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      const properties = environment.variables.map((item) =>
        `<con:property><con:name>${esc(item.key)}</con:name><con:value>${esc(item.value)}</con:value></con:property>`,
      ).join("");
      return {
        name: `${name}-soapui-environment.xml`,
        content: `<?xml version="1.0" encoding="UTF-8"?><con:soapui-project xmlns:con="http://eviware.com/soapui/config" name="${esc(environment.name)}"><con:environment name="${esc(environment.name)}"><con:properties>${properties}</con:properties></con:environment></con:soapui-project>`,
      };
    }
  }
}

function yamlPosting(value: unknown): string {
  return stringifyYaml(value, { lineWidth: 0 });
}

function pawXml(model: ExternalExportModel) {
  const esc = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const objects: string[] = [];
  const attr = (name: string, value: string) => `<attribute name="${esc(name)}">${esc(value)}</attribute>`;
  const rel = (name: string, ids: string[]) => `<relationship name="${esc(name)}" idrefs="${ids.join(" ")}"/>`;
  const tree = requestTree(model);
  const visit = (node: typeof tree, parentId: string | null) => {
    const children: string[] = [];
    for (const folder of node.folders) {
      const id = `folder-${folder.id}`;
      visit(folder, id);
      children.push(id);
    }
    for (const request of node.requests) {
      const id = `request-${request.id}`;
      const headers = withAuthHeader(request).map((item, index) => {
        const paramId = `${id}-header-${index}`;
        objects.push(`<object type="LMHEADER" id="${paramId}">${attr("name", item.key)}${attr("value", item.value)}${attr("enabled", item.enabled ? "1" : "0")}${attr("order", String(index))}</object>`);
        return paramId;
      });
      const query = withAuthQuery(request).map((item, index) => {
        const paramId = `${id}-query-${index}`;
        objects.push(`<object type="LMURLPARAMETER" id="${paramId}">${attr("name", item.key)}${attr("value", item.value)}${attr("enabled", item.enabled ? "1" : "0")}${attr("order", String(index))}</object>`);
        return paramId;
      });
      objects.push(`<object type="LMREQUEST" id="${id}">${attr("name", request.name)}${attr("method", request.method)}${attr("url", request.url)}${attr("body", request.body)}${attr("order", String(request.order))}${rel("parent", parentId ? [parentId] : [])}${rel("headers", headers)}${rel("urlparameters", query)}</object>`);
      children.push(id);
    }
    if (parentId) {
      const folder = model.folders.find((item) => `folder-${item.id}` === parentId);
      objects.push(`<object type="LMREQUESTGROUP" id="${parentId}">${attr("name", folder?.name ?? "")}${attr("order", String(folder?.order ?? 0))}${rel("parent", folder?.parentId ? [`folder-${folder.parentId}`] : [])}${rel("children", children)}</object>`);
    }
  };
  visit(tree, null);
  const environmentObjects = model.environments.flatMap((environment, envIndex) => {
    const envId = `environment-${envIndex}`;
    const domainId = `domain-${envIndex}`;
    const values: string[] = [];
    const vars = environment.variables.map((variable, varIndex) => {
      const varId = `variable-${envIndex}-${varIndex}`;
      const valueId = `value-${envIndex}-${varIndex}`;
      objects.push(`<object type="LMENVIRONMENTVARIABLE" id="${varId}">${attr("uuid", varId)}${attr("name", variable.key)}</object>`);
      objects.push(`<object type="LMENVIRONMENTVARIABLEVALUE" id="${valueId}">${attr("value", variable.value)}${rel("variable", [varId])}${rel("environment", [envId])}</object>`);
      values.push(valueId);
      return varId;
    });
    return [
      `<object type="LMENVIRONMENTDOMAIN" id="${domainId}">${attr("name", model.name)}${attr("order", String(envIndex))}</object>`,
      `<object type="LMENVIRONMENT" id="${envId}">${attr("name", environment.name)}${attr("order", String(envIndex))}${rel("domain", [domainId])}</object>`,
      ...vars.map(() => ""),
    ];
  });
  return `<?xml version="1.0" encoding="UTF-8"?><archive>${[...objects, ...environmentObjects.filter(Boolean)].join("")}</archive>`;
}
