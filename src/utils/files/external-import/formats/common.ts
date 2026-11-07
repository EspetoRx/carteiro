import { asRecord, asString, isRecord, records } from "../shared";
import type { ExternalFile, ExternalSourceId, ImportedBundle } from "../types";

export interface ParsedInput {
  file: ExternalFile;
  extension: string;
  text: string;
  /** JSON or YAML document, when the file could be parsed as structured data. */
  data: unknown;
}

export interface FormatParser {
  id: ExternalSourceId;
  detect(input: ParsedInput): boolean;
  parse(input: ParsedInput): ImportedBundle[];
}

/** Joins form-like bodies (`[{ key, value }]`) into `key=value` lines that remain editable. */
function formEntries(value: unknown, separator: string): string {
  return records(value)
    .filter((entry) => entry.disabled !== true && entry.enabled !== false && entry.isDisabled !== true)
    .map((entry) => `${asString(entry.key ?? entry.name)}=${asString(entry.value)}`)
    .join(separator);
}

/** Extracts the text body from the body shapes used by the supported clients. */
export function bodyText(value: unknown): string {
  if (typeof value === "string") return value;
  if (!isRecord(value)) return "";
  const mode = asString(value.mode ?? value.type ?? value.bodyType).toLowerCase();
  if (mode === "graphql" && isRecord(value.graphql)) {
    const graphql = value.graphql;
    return JSON.stringify({ query: asString(graphql.query), variables: graphql.variables ?? {} }, null, 2);
  }
  if (mode === "urlencoded" && Array.isArray(value.urlencoded)) return formEntries(value.urlencoded, "&");
  if (mode === "formdata" && Array.isArray(value.formdata)) return formEntries(value.formdata, "\n");
  for (const key of ["raw", "text", "json", "xml", "body", "value", "data", "content"]) {
    const item = value[key];
    if (typeof item === "string") return item;
    if (isRecord(item) && typeof item.value === "string") return item.value;
    if (Array.isArray(item) && item.every((part) => typeof part === "string")) return item.join("\n");
  }
  for (const key of ["params", "form", "formUrlEncoded", "urlencoded", "formdata", "multipartForm", "fields"]) {
    if (Array.isArray(value[key]) && value[key].length) return formEntries(value[key], key === "formUrlEncoded" || key === "urlencoded" ? "&" : "\n");
  }
  return "";
}

/** Flattens nested variable objects into dot-separated keys, as used by Insomnia and Restfox. */
export function flattenVariables(value: unknown, prefix = ""): { key: string; value: string; enabled: boolean }[] {
  return Object.entries(asRecord(value)).flatMap(([key, item]) => {
    const name = prefix ? `${prefix}.${key}` : key;
    if (isRecord(item)) return flattenVariables(item, name);
    return [{ key: name, value: Array.isArray(item) ? JSON.stringify(item) : asString(item), enabled: true }];
  });
}

export function sortBy<T>(items: T[], key: (item: T) => number): T[] {
  return [...items].sort((a, b) => key(a) - key(b));
}
