import { asNumber, asRecord, asString, authFrom, authReader, BundleBuilder, fileBaseName, isRecord, rawParams, records } from "../shared";
import type { ImportedBundle } from "../types";
import { bodyText, sortBy, type FormatParser } from "./common";

type JsonRecord = Record<string, unknown>;

/** Yaak "Export Data" file (`yaakVersion`, `yaakSchema`, `resources`). */
export const yaakParser: FormatParser = {
  id: "yaak",
  detect: ({ data }) => isRecord(data) && ("yaakVersion" in data || "yaakSchema" in data) && isRecord(data.resources),
  parse: ({ data, file }) => {
    const resources = asRecord(asRecord(data).resources);
    const workspaces = records(resources.workspaces);
    const folders = records(resources.folders);
    const requests = records(resources.httpRequests);
    const environments = records(resources.environments);
    const groups = workspaces.length ? workspaces : [{ id: "", name: fileBaseName(file.name) }];

    return groups.map((workspace): ImportedBundle => {
      const workspaceId = asString(workspace.id);
      const inWorkspace = (item: JsonRecord) => !workspaceId || asString(item.workspaceId) === workspaceId;
      const builder = new BundleBuilder("yaak", asString(workspace.name) || fileBaseName(file.name), "yaak");
      const priority = (item: JsonRecord) => asNumber(item.sortPriority);
      const visit = (parentId: string, folderId: string | null) => {
        const children = [
          ...folders.filter((item) => inWorkspace(item) && asString(item.folderId) === parentId).map((item) => ({ kind: "folder", item })),
          ...requests.filter((item) => inWorkspace(item) && asString(item.folderId) === parentId).map((item) => ({ kind: "request", item })),
        ];
        for (const { kind, item } of sortBy(children, (child) => priority(child.item))) {
          if (kind === "folder") {
            visit(asString(item.id), builder.addFolder(asString(item.name), folderId));
            continue;
          }
          const authType = asString(item.authenticationType);
          const auth = asRecord(item.authentication);
          builder.addRequest({
            name: asString(item.name),
            method: asString(item.method, "GET"),
            url: asString(item.url),
            queryParams: rawParams(item.urlParameters).filter((param) => param.key),
            headers: rawParams(item.headers),
            auth: auth.disabled === true ? { type: "none" } : authFrom(authType, authReader(auth)),
            body: bodyText(item.body),
          }, folderId);
        }
      };
      visit("", null);

      const scoped = environments.filter((item) => inWorkspace(item) && asString(item.parentModel) !== "folder");
      // Schema v4+: parentModel/parentId; v3: base flag; v2: environmentId pointing to the base.
      const parentOf = (item: JsonRecord) => asString(item.parentModel) === "environment"
        ? asString(item.parentId)
        : asString(item.environmentId);
      const isBase = (item: JsonRecord) => asString(item.parentModel) === "workspace" || item.base === true ||
        (!item.parentModel && item.base === undefined && !parentOf(item) &&
          scoped.some((other) => parentOf(other) === asString(item.id)));
      const base = scoped.find(isBase);
      const baseVariables = [...rawParams(workspace.variables), ...rawParams(base?.variables)];
      const children = scoped.filter((item) => item !== base);
      if (!children.length && baseVariables.length) builder.addEnvironment(asString(base?.name) || "Global Variables", baseVariables);
      for (const environment of children) {
        const own = rawParams(environment.variables);
        const keys = new Set(own.map((variable) => variable.key));
        builder.addEnvironment(asString(environment.name), [...baseVariables.filter((variable) => !keys.has(variable.key)), ...own]);
      }
      return builder.bundle;
    });
  },
};
