import { asNumber, BundleBuilder, fileBaseName, parseJson } from "../shared";
import type { RawParam } from "../types";
import { sortBy, type FormatParser } from "./common";
import { childrenNamed, descendants, parseXml, textOf, type XmlNode } from "./xml";

interface PawObject {
  id: string;
  type: string;
  attrs: Map<string, string>;
  rels: Map<string, string[]>;
}

function readObjects(root: XmlNode): Map<string, PawObject> {
  const objects = new Map<string, PawObject>();
  for (const node of descendants(root, "object")) {
    objects.set(node.attrs.id, {
      id: node.attrs.id,
      type: (node.attrs.type ?? "").toUpperCase(),
      attrs: new Map(childrenNamed(node, "attribute").map((attr) => [attr.attrs.name, textOf(attr)])),
      rels: new Map(childrenNamed(node, "relationship").map((rel) => [
        rel.attrs.name,
        (rel.attrs.idrefs ?? "").split(/\s+/).filter(Boolean),
      ])),
    });
  }
  return objects;
}

/**
 * Paw stores values with environment references as JSON "dynamic strings":
 * `["https://", {"data":{"environmentVariable":"<uuid>"}, ...}, "/path"]`.
 */
function unescapePaw(value: string) {
  return value.replace(/\\(["/\\])/g, "$1");
}

function encodeBase64(value: string) {
  return btoa(Array.from(new TextEncoder().encode(value), (byte) => String.fromCharCode(byte)).join(""));
}

function dynamicParts(parts: unknown[], variables: Map<string, string>): string {
  return parts.map((part) => {
    if (typeof part === "string") return unescapePaw(part);
    const dynamic = part as { data?: Record<string, unknown>; identifier?: string };
    const data = dynamic?.data ?? {};
    const nested = (item: unknown) => Array.isArray(item)
      ? dynamicParts(item, variables)
      : typeof item === "string" ? dynamicString(item, variables) : "";
    if (typeof data.environmentVariable === "string") {
      const name = variables.get(data.environmentVariable);
      return name ? `{{${name}}}` : "";
    }
    // Basic auth is kept as an Authorization header, which the importer turns into auth settings.
    if (dynamic.identifier === "com.luckymarmot.BasicAuthDynamicValue") {
      return `Basic ${encodeBase64(`${nested(data.username)}:${nested(data.password)}`)}`;
    }
    for (const key of ["json", "text", "string", "value"]) {
      if (typeof data[key] === "string") return unescapePaw(data[key] as string);
    }
    return "";
  }).join("");
}

function dynamicString(value: string, variables: Map<string, string>): string {
  const trimmed = value.trim();
  if (!trimmed.startsWith("[")) return value;
  const parts = parseJson(trimmed);
  if (!Array.isArray(parts)) return value;
  return dynamicParts(parts, variables);
}

/** Paw / RapidAPI for Mac document (`.paw`, Core Data XML). */
export const pawParser: FormatParser = {
  id: "paw",
  detect: ({ text, extension }) => extension === "paw" || /<object\b[^>]*\btype=["']LMREQUEST["']/i.test(text),
  parse: ({ text, file }) => {
    const objects = readObjects(parseXml(text));
    const ofType = (type: string) => [...objects.values()].filter((object) => object.type === type);
    const order = (object: PawObject) => asNumber(object.attrs.get("order"));
    const variableNames = new Map<string, string>();
    for (const variable of ofType("LMENVIRONMENTVARIABLE")) {
      variableNames.set(variable.attrs.get("uuid") ?? variable.id, variable.attrs.get("name") ?? "");
      variableNames.set(variable.id, variable.attrs.get("name") ?? "");
    }
    const value = (raw = "") => dynamicString(raw, variableNames);
    const builder = new BundleBuilder("paw", fileBaseName(file.name));

    const keyValues = (ids: string[] = []): RawParam[] => sortBy(
      ids.map((id) => objects.get(id)).filter((object): object is PawObject => !!object),
      order,
    ).map((object) => ({
      key: value(object.attrs.get("name")),
      value: value(object.attrs.get("value")),
      enabled: object.attrs.get("enabled") !== "0" && object.attrs.get("enabled") !== "NO",
    }));

    const treeTypes = new Set(["LMREQUEST", "LMREQUESTGROUP"]);
    const isRoot = (object: PawObject) => !(object.rels.get("parent") ?? []).some((id) => treeTypes.has(objects.get(id)?.type ?? ""));
    const visit = (items: PawObject[], folderId: string | null) => {
      for (const item of sortBy(items, order)) {
        if (item.type === "LMREQUESTGROUP") {
          const children = (item.rels.get("children") ?? []).map((id) => objects.get(id)).filter((child): child is PawObject => !!child);
          visit(children, builder.addFolder(item.attrs.get("name") ?? "", folderId));
        } else if (item.type === "LMREQUEST") {
          builder.addRequest({
            name: item.attrs.get("name"),
            method: item.attrs.get("method") || "GET",
            url: value(item.attrs.get("url")),
            headers: keyValues(item.rels.get("headers")),
            queryParams: keyValues(item.rels.get("urlparameters")),
            body: value(item.attrs.get("body")),
          }, folderId);
        }
      }
    };
    visit([...objects.values()].filter((object) => treeTypes.has(object.type) && isRoot(object)), null);

    const values = ofType("LMENVIRONMENTVARIABLEVALUE");
    const domains = sortBy(ofType("LMENVIRONMENTDOMAIN"), order);
    for (const environment of sortBy(ofType("LMENVIRONMENT"), order)) {
      const domain = domains.find((item) => (environment.rels.get("domain") ?? []).includes(item.id));
      const name = environment.attrs.get("name") ?? "";
      const variables = values
        .filter((item) => (item.rels.get("environment") ?? []).includes(environment.id))
        .flatMap((item) => {
          const variable = objects.get((item.rels.get("variable") ?? [])[0] ?? "");
          return variable ? [{ order: order(variable), key: variable.attrs.get("name") ?? "", value: value(item.attrs.get("value")) }] : [];
        });
      builder.addEnvironment(
        domains.length > 1 && domain ? `${domain.attrs.get("name")} - ${name}` : name,
        sortBy(variables, (item) => item.order).map(({ key, value: variableValue }) => ({ key, value: variableValue, enabled: true })),
      );
    }
    return [builder.bundle];
  },
};
