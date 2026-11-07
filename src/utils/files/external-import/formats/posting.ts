import { parse as parseYaml } from "yaml";
import { asRecord, asString, authFrom, authReader, BundleBuilder, fileBaseName, rawParams, records, directoryOf } from "../shared";
import type { ExternalFile, ImportedBundle, RawParam } from "../types";

export function isPostingRequestFile(name: string) {
  return /\.posting\.ya?ml$/i.test(name);
}

export function isDotEnvFile(name: string) {
  return /(^|\.)env$/i.test(name) || /^\.env(\.|$)/i.test(name);
}

export function parseDotEnv(content: string): RawParam[] {
  return content.split(/\r?\n/).flatMap((line) => {
    const match = line.match(/^\s*(?:export\s+)?([\w.-]+)\s*=\s*(.*?)\s*$/);
    if (!match) return [];
    const value = match[2].replace(/^(['"])(.*)\1$/, "$2");
    return [{ key: match[1], value, enabled: true }];
  });
}

/**
 * Posting (TUI client) collection: a directory tree of `*.posting.yaml`
 * requests; environments are dotenv files.
 */
export function parsePostingFiles(files: ExternalFile[]): ImportedBundle {
  const requests = files.filter((file) => isPostingRequestFile(file.name));
  const dirs = requests.map((file) => directoryOf(file.path));
  const rootDir = dirs.reduce<string[] | undefined>((common, dir) => {
    if (!common) return dir;
    const length = common.findIndex((part, index) => dir[index] !== part);
    return length < 0 ? common : common.slice(0, length);
  }, undefined) ?? [];
  const name = rootDir[rootDir.length - 1] || "Posting";
  const builder = new BundleBuilder("posting", name, "dollar");
  const folderIds = new Map<string, string>();
  const ensureFolder = (dir: string[]): string | null => {
    if (!dir.length) return null;
    const key = dir.join("/");
    if (!folderIds.has(key)) folderIds.set(key, builder.addFolder(dir[dir.length - 1], ensureFolder(dir.slice(0, -1))));
    return folderIds.get(key)!;
  };

  const sortKey = (file: ExternalFile) => [...directoryOf(file.path), file.name].join("/");
  const sorted = [...requests].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  for (const file of sorted) {
    const data = asRecord(parseYaml(file.content));
    const auth = asRecord(data.auth);
    const type = asString(auth.type);
    const body = asRecord(data.body);
    const form = records(body.form_data);
    const dir = directoryOf(file.path);
    builder.addRequest({
      name: asString(data.name) || fileBaseName(file.name).replace(/\.posting$/i, ""),
      method: asString(data.method, "GET"),
      url: asString(data.url),
      queryParams: rawParams(data.params),
      headers: rawParams(data.headers),
      auth: authFrom(type.replace(/_token$/, ""), authReader(auth[type], auth)),
      body: asString(body.content) || form.map((entry) => `${asString(entry.name)}=${asString(entry.value)}`).join("&"),
    }, ensureFolder(dir.slice(rootDir.length)));
  }

  for (const file of files.filter((item) => isDotEnvFile(item.name))) {
    builder.addEnvironment(file.name.replace(/^\.env\.?/, "").replace(/\.env$/i, "") || file.name, parseDotEnv(file.content));
  }
  return builder.bundle;
}
