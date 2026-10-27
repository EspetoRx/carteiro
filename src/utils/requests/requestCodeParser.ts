import type { ParsedRequestCode } from "../../types/requests/requestCode";
import { extractBody } from "./code-parser/body";
import { extractHeaders } from "./code-parser/headers";
import { detectLanguage, extractMethod, extractUrl } from "./code-parser/metadata";

export function parseRequestCode(source: string): ParsedRequestCode {
  const code = source.trim();
  if (!code) throw new Error("Paste a request snippet first.");

  const url = extractUrl(code);
  if (!url) throw new Error("Could not find a literal HTTP or HTTPS URL.");

  const headerParams = extractHeaders(code).map(([key, value], index) => ({
    id: `pasted-header-${index}`,
    key,
    value,
    enabled: true,
    show: true,
    isApiKey: false,
  }));

  return {
    language: detectLanguage(code),
    request: {
      method: extractMethod(code),
      url,
      reqBody: extractBody(code),
      headerParams,
      queryParams: [],
    },
  };
}
export type { ParsedRequestCode } from "../../types/requests/requestCode";
