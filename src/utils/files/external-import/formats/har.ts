import { asRecord, asString, BundleBuilder, fileBaseName, isRecord, rawParams, records } from "../shared";
import type { ExternalSourceId } from "../types";
import { type FormatParser } from "./common";

/**
 * HTTP Archive (HAR 1.2). Every entry becomes a request and the archive order
 * becomes a flow, since a HAR records a real sequence of calls.
 */
export function harParser(id: ExternalSourceId = "har"): FormatParser {
  return {
    id,
    detect: ({ data }) => isRecord(data) && isRecord(data.log) && Array.isArray(data.log.entries),
    parse: ({ data, file }) => {
      const log = asRecord(asRecord(data).log);
      const creator = asString(asRecord(log.creator).name);
      const source: ExternalSourceId = /api ?dash/i.test(creator) ? "api-dash" : id;
      const builder = new BundleBuilder(source, fileBaseName(file.name));
      const pages = new Map(records(log.pages).map((page) => [asString(page.id), asString(page.title)]));
      const folders = new Map<string, string>();
      const ids: string[] = [];
      for (const entry of records(log.entries)) {
        const request = asRecord(entry.request);
        const pageTitle = pages.get(asString(entry.pageref));
        let folderId: string | null = null;
        if (pageTitle) {
          if (!folders.has(pageTitle)) folders.set(pageTitle, builder.addFolder(pageTitle));
          folderId = folders.get(pageTitle)!;
        }
        const postData = asRecord(request.postData);
        // API Dash writes "Request name | id:xyz" into the entry comment.
        const comment = asString(entry.comment ?? request.comment).replace(/\s*\|\s*id:\S*\s*$/, "");
        const added = builder.addRequest({
          name: comment || undefined,
          method: asString(request.method, "GET"),
          url: asString(request.url),
          queryParams: rawParams(request.queryString),
          headers: rawParams(request.headers).filter((header) => !header.key.startsWith(":")),
          body: asString(postData.text) ||
            rawParams(postData.params).map((param) => `${param.key}=${param.value}`).join("&"),
        }, folderId);
        if (added) ids.push(added.id);
      }
      builder.addFlow(fileBaseName(file.name), ids);
      return [builder.bundle];
    },
  };
}
