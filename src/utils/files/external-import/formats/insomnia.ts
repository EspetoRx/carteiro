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
import { joinScripts } from "../scripts";
import type { ImportedBundle, RawRequest } from "../types";
import { bodyText, flattenVariables, sortBy, type FormatParser } from "./common";

type JsonRecord = Record<string, unknown>;

function insomniaAuth(value: unknown) {
  const auth = asRecord(value);
  if (auth.disabled === true) return { type: "none" as const };
  const read = authReader(auth);
  const type = asString(auth.type);
  if (type.toLowerCase() === "apikey") {
    return {
      type: "apiKey" as const,
      apiKeyKey: read("key"),
      apiKeyValue: read("value"),
      apiKeyAddTo: asString(auth.addTo).toLowerCase().includes("query") ? "query" as const : "header" as const,
    };
  }
  return authFrom(type, read);
}

interface InsomniaScripts {
  preRequest?: string;
  test?: string;
}

/** v4 keeps `preRequestScript`/`afterResponseScript`; v5 uses `scripts.preRequest`/`scripts.afterResponse`. */
function insomniaScripts(item: JsonRecord, parent: InsomniaScripts = {}): InsomniaScripts {
  const scripts = asRecord(item.scripts);
  return {
    preRequest: joinScripts(parent.preRequest, asString(item.preRequestScript ?? scripts.preRequest)),
    test: joinScripts(parent.test, asString(item.afterResponseScript ?? scripts.afterResponse)),
  };
}

function insomniaDescription(item: JsonRecord) {
  return asString(item.description ?? asRecord(item.meta).description);
}

function insomniaRequest(item: JsonRecord, parent: InsomniaScripts = {}): RawRequest {
  return {
    name: asString(item.name),
    method: asString(item.method, "GET"),
    url: asString(item.url),
    queryParams: rawParams(item.parameters),
    headers: rawParams(item.headers),
    auth: insomniaAuth(item.authentication),
    body: bodyText(item.body),
    scripts: { dialect: "insomnia", ...insomniaScripts(item, parent) },
    description: insomniaDescription(item),
  };
}

function addFolder(builder: BundleBuilder, item: JsonRecord, folderId: string | null) {
  const name = asString(item.name);
  if (insomniaDescription(item).trim()) builder.addWarning({ code: "description-dropped", subject: name });
  return builder.addFolder(name, folderId);
}

/** Insomnia 9+ stores typed key/value pairs in `kvPairData`; `type: "secret"` values are masked in the app. */
function withSecrets(environment: JsonRecord | undefined) {
  const secrets = new Set(records(environment?.kvPairData)
    .filter((entry) => asString(entry.type).toLowerCase() === "secret")
    .map((entry) => asString(entry.name)));
  return flattenVariables(environment?.data).map((variable) =>
    secrets.has(variable.key) ? { ...variable, secret: true } : variable);
}

function addEnvironmentTree(builder: BundleBuilder, base: JsonRecord | undefined, children: JsonRecord[]) {
  const baseVariables = withSecrets(base);
  if (!children.length) {
    if (base && baseVariables.length) builder.addEnvironment(asString(base.name) || "Base Environment", baseVariables);
    return;
  }
  for (const child of children) {
    const own = withSecrets(child);
    const ownKeys = new Set(own.map((variable) => variable.key));
    builder.addEnvironment(
      asString(child.name) || "Environment",
      [...baseVariables.filter((variable) => !ownKeys.has(variable.key)), ...own],
    );
  }
}

/** Insomnia v4 export (`_type: "export"`, `resources`). Also used by Insomnium. */
function parseV4(root: JsonRecord, fallbackName: string): ImportedBundle[] {
  const resources = records(root.resources);
  const workspaces = resources.filter((item) => item._type === "workspace");
  const groups = workspaces.length ? workspaces : [{ _id: "__root__", name: fallbackName }];
  const childrenOf = (parentId: string) =>
    sortBy(resources.filter((item) => asString(item.parentId) === parentId), (item) => asNumber(item.metaSortKey));

  return groups.map((workspace) => {
    const workspaceId = asString(workspace._id);
    const builder = new BundleBuilder("insomnia", asString(workspace.name) || fallbackName, "insomnia");
    const visit = (parentId: string, folderId: string | null, scripts: InsomniaScripts = {}) => {
      for (const item of childrenOf(parentId)) {
        if (item._type === "request_group") {
          visit(asString(item._id), addFolder(builder, item, folderId), insomniaScripts(item, scripts));
        } else if (item._type === "request") builder.addRequest(insomniaRequest(item, scripts), folderId);
      }
    };
    if (workspaces.length) {
      visit(workspaceId, null);
    } else {
      const ids = new Set(resources.map((item) => asString(item._id)));
      const roots = new Set(resources.filter((item) => !ids.has(asString(item.parentId))).map((item) => asString(item.parentId)));
      for (const parentId of roots) visit(parentId, null);
    }

    const environments = resources.filter((item) => item._type === "environment");
    const environmentIds = new Set(environments.map((item) => asString(item._id)));
    const bases = environments.filter((item) => !environmentIds.has(asString(item.parentId)) &&
      (!workspaces.length || asString(item.parentId) === workspaceId));
    for (const base of bases) {
      addEnvironmentTree(builder, base, environments.filter((item) => asString(item.parentId) === asString(base._id)));
    }
    return builder.bundle;
  });
}

function addV5Items(builder: BundleBuilder, items: unknown, folderId: string | null, scripts: InsomniaScripts = {}) {
  const ordered = sortBy(records(items), (item) => asNumber(asRecord(item.meta).sortKey));
  for (const item of ordered) {
    if (Array.isArray(item.children)) {
      addV5Items(builder, item.children, addFolder(builder, item, folderId), insomniaScripts(item, scripts));
    } else if (typeof item.url === "string") builder.addRequest(insomniaRequest(item, scripts), folderId);
  }
}

function addV5Environments(builder: BundleBuilder, value: unknown) {
  const environment = asRecord(value);
  if (!Object.keys(environment).length) return;
  addEnvironmentTree(builder, environment, records(environment.subEnvironments));
}

/** Insomnia v5 YAML export (`type: collection.insomnia.rest/5.0` or `environment.insomnia.rest/5.0`). */
function parseV5(root: JsonRecord, fallbackName: string): ImportedBundle[] {
  const builder = new BundleBuilder("insomnia", asString(root.name) || fallbackName, "insomnia");
  addV5Items(builder, root.collection, null);
  addV5Environments(builder, root.environments);
  if (asString(root.type).startsWith("environment.") && !root.environments) {
    addV5Environments(builder, { name: root.name, data: root.data, subEnvironments: root.subEnvironments });
  }
  return [builder.bundle];
}

export const insomniaParser: FormatParser = {
  id: "insomnia",
  detect: ({ data }) => isRecord(data) && (
    (Array.isArray(data.resources) && (data._type === "export" || "__export_format" in data ||
      records(data.resources).some((item) => typeof item._type === "string"))) ||
    /\.insomnia\.rest\//.test(asString(data.type))
  ),
  parse: ({ data, file }) => {
    const root = asRecord(data);
    const fallbackName = fileBaseName(file.name);
    return Array.isArray(root.resources) ? parseV4(root, fallbackName) : parseV5(root, fallbackName);
  },
};
