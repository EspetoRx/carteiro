import type { HttpResponsePayload } from "../../types/requests/http";

export type DifferenceKind = "added" | "removed" | "changed" | "equal";
export function compareHeaders(left: Record<string, string>, right: Record<string, string>) {
  const normalize = (headers: Record<string, string>) => new Map(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]),
  );
  const before = normalize(left);
  const after = normalize(right);
  return [...new Set([...before.keys(), ...after.keys()])].sort().map(name => ({
    name,
    before: before.get(name),
    after: after.get(name),
    kind: !before.has(name) ? "added" : !after.has(name) ? "removed" : before.get(name) === after.get(name) ? "equal" : "changed",
  } satisfies { name: string; before?: string; after?: string; kind: DifferenceKind }));
}

export function comparisonBody(response: HttpResponsePayload) {
  if (response.is_binary || response.body_base64) return response.body_base64 || "";
  try {
    return JSON.stringify(JSON.parse(response.body), null, 2);
  } catch {
    return response.body;
  }
}

export function compareResponses(before: HttpResponsePayload, after: HttpResponsePayload) {
  return {
    statusChanged: before.status !== after.status || before.status_text !== after.status_text,
    headers: compareHeaders(before.headers, after.headers),
    bodyChanged: comparisonBody(before) !== comparisonBody(after),
    binary: !!(before.is_binary || after.is_binary || before.body_base64 || after.body_base64),
  };
}
