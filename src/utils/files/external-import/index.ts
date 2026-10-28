import { parse as parseYaml } from "yaml";
import { asString, BundleBuilder, fileBaseName, isRecord, parseJson, rawParams } from "./shared";
import type { ExternalFile, ExternalSourceId, ImportedBundle } from "./types";
import { bodyText, type FormatParser, type ParsedInput } from "./formats/common";
import { brunoEnvironmentJsonParser, brunoJsonParser, isBruRequest, openCollectionParser, parseBrunoFiles } from "./formats/bruno";
import {
  apiDashEnvironmentParser,
  arcParser,
  firecampEnvironmentParser,
  firecampParser,
  hoppscotchParser,
  httpieParser,
  restfoxParser,
  thunderClientParser,
} from "./formats/clients";
import { harParser } from "./formats/har";
import { insomniaParser } from "./formats/insomnia";
import { pawParser } from "./formats/paw";
import { isDotEnvFile, isPostingRequestFile, parsePostingFiles } from "./formats/posting";
import { parsePostmanDocument, postmanDump, postmanFamily } from "./formats/postman";
import { soapuiParser } from "./formats/soapui";
import { yaakParser } from "./formats/yaak";

export type { ExternalFile, ImportedBundle } from "./types";

export const EXTERNAL_IMPORT_EXTENSIONS = ["json", "yaml", "yml", "bru", "paw", "har", "xml", "env"];

/** Clients whose exports are recognized, with the formats accepted for each. */
export const EXTERNAL_IMPORT_SOURCES: { id: ExternalSourceId; label: string; formats: string }[] = [
  { id: "postman", label: "Postman", formats: "Collection v1/v2.0/v2.1, environment, globals, data dump" },
  { id: "insomnia", label: "Insomnia / Insomnium", formats: "Export v4 (JSON) and v5 (YAML)" },
  { id: "bruno", label: "Bruno", formats: ".bru files, bruno.json, collection JSON, OpenCollection YAML, environment JSON" },
  { id: "apidog", label: "Apidog", formats: "Postman-compatible export (collections, test scenarios and environments)" },
  { id: "paw", label: "Paw / RapidAPI for Mac", formats: ".paw document (Core Data XML)" },
  { id: "firecamp", label: "Firecamp", formats: "Collection and environment JSON" },
  { id: "yaak", label: "Yaak", formats: "Export Data JSON (schema 2-4)" },
  { id: "api-dash", label: "API Dash", formats: "Export Data (HAR) and environment model JSON" },
  { id: "hoppscotch", label: "Hoppscotch", formats: "Collection and environment JSON" },
  { id: "thunder-client", label: "Thunder Client", formats: "Collection and environment JSON" },
  { id: "advanced-rest-client", label: "Advanced REST Client", formats: "ARC data export" },
  { id: "restfox", label: "Restfox", formats: "Restfox JSON export" },
  { id: "httpie", label: "HTTPie Desktop", formats: "Collection, workspace and request export" },
  { id: "posting", label: "Posting", formats: "*.posting.yaml files and dotenv environments" },
  { id: "soapui", label: "SoapUI / ReadyAPI", formats: "Project XML (REST, SOAP, HTTP, test cases, properties)" },
  { id: "har", label: "HAR 1.2", formats: "Browser and client HTTP archives" },
];

const PARSERS: FormatParser[] = [
  insomniaParser,
  yaakParser,
  thunderClientParser,
  arcParser,
  restfoxParser,
  httpieParser,
  firecampParser,
  firecampEnvironmentParser,
  brunoJsonParser,
  openCollectionParser,
  brunoEnvironmentJsonParser,
  hoppscotchParser,
  apiDashEnvironmentParser,
  harParser(),
  postmanDump,
  postmanFamily("postman"),
  pawParser,
  soapuiParser,
];

function extensionOf(name: string) {
  return name.split(".").pop()?.toLowerCase() ?? "";
}

function structuredData(file: ExternalFile, extension: string): unknown {
  const json = parseJson(file.content);
  if (json !== undefined) return json;
  if (["yaml", "yml"].includes(extension) || (!file.content.trimStart().startsWith("<") && extension !== "bru")) {
    try {
      return parseYaml(file.content);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/** Last resort: any nested object with `method` and `url`/`uri`/`endpoint`. */
function parseGeneric(input: ParsedInput): ImportedBundle[] {
  const builder = new BundleBuilder("postman", fileBaseName(input.file.name));
  const visit = (value: unknown, depth: number) => {
    if (depth > 12) return;
    if (Array.isArray(value)) return value.forEach((item) => visit(item, depth + 1));
    if (!isRecord(value)) return;
    const url = value.url ?? value.uri ?? value.endpoint;
    if (typeof value.method === "string" && (typeof url === "string" || isRecord(url))) {
      builder.addRequest({
        name: asString(value.name ?? value.title),
        method: value.method,
        url: typeof url === "string" ? url : asString(url.raw),
        headers: rawParams(value.headers ?? value.header ?? value.headerParams),
        queryParams: rawParams(value.queryParams ?? value.params ?? value.parameters),
        body: bodyText(value.body ?? value.reqBody),
      });
      return;
    }
    for (const item of Object.values(value)) visit(item, depth + 1);
  };
  visit(input.data, 0);
  return builder.bundle.requests.length ? [builder.bundle] : [];
}

function hasContent(bundle: ImportedBundle) {
  return bundle.requests.length > 0 || bundle.environments.length > 0 || bundle.flows.length > 0 || bundle.folders.length > 0;
}

export function parseExternalFile(file: ExternalFile): ImportedBundle[] {
  const extension = extensionOf(file.name);
  const input: ParsedInput = { file, extension, text: file.content, data: structuredData(file, extension) };
  const parser = PARSERS.find((candidate) => {
    try {
      return candidate.detect(input);
    } catch {
      return false;
    }
  });
  const bundles = parser ? parser.parse(input) : parseGeneric(input);
  return bundles.filter(hasContent);
}

/**
 * Parses files exported by other API clients. Multi-file formats (Bruno
 * `.bru` folders and Posting `*.posting.yaml` trees) are grouped into one
 * bundle; every other file is detected by its structure.
 */
export function parseExternalFiles(files: ExternalFile[]): ImportedBundle[] {
  const bruno = files.filter((file) => extensionOf(file.name) === "bru" || file.name.toLowerCase() === "bruno.json");
  const posting = files.filter((file) => isPostingRequestFile(file.name) || isDotEnvFile(file.name));
  const grouped = new Set([...bruno, ...posting]);
  const bundles: ImportedBundle[] = [];
  const errors: string[] = [];

  if (bruno.some((file) => extensionOf(file.name) === "bru")) {
    try {
      const bundle = parseBrunoFiles(bruno);
      if (hasContent(bundle)) bundles.push(bundle);
    } catch (error) {
      errors.push(`Bruno: ${error instanceof Error ? error.message : String(error)}`);
    }
  } else {
    for (const file of bruno) grouped.delete(file);
  }
  if (posting.length) {
    try {
      const bundle = parsePostingFiles(posting);
      if (hasContent(bundle)) bundles.push(bundle);
    } catch (error) {
      errors.push(`Posting: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  for (const file of files.filter((item) => !grouped.has(item))) {
    try {
      const parsed = parseExternalFile(file);
      if (!parsed.length) errors.push(`${file.name}: formato não reconhecido.`);
      bundles.push(...parsed);
    } catch (error) {
      errors.push(`${file.name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  if (!bundles.length && errors.length) throw new Error(errors.join("\n"));
  return bundles;
}

export { isBruRequest, parsePostmanDocument };
