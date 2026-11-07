import type { ImportedBundle, ImportWarningCode } from "./types";

export type ImportReportScope = "workspace" | "environment" | "request" | "flow";

export interface ImportWarningGroup {
  code: ImportWarningCode;
  subjects: string[];
}

const WARNING_ORDER: ImportWarningCode[] = [
  "script-partially-converted",
  "script-not-converted",
  "auth-unsupported",
  "secret-value-empty",
  "description-dropped",
];

const ENVIRONMENT_WARNINGS = new Set<ImportWarningCode>(["secret-value-empty"]);

/** Only warnings about data the chosen import actually creates are reported. */
function appliesTo(code: ImportWarningCode, scope: ImportReportScope) {
  if (scope === "workspace") return true;
  return scope === "environment" ? ENVIRONMENT_WARNINGS.has(code) : !ENVIRONMENT_WARNINGS.has(code);
}

/** Groups the conversion warnings of the imported bundles by kind, without repeated subjects. */
export function summarizeImportWarnings(bundles: ImportedBundle[], scope: ImportReportScope): ImportWarningGroup[] {
  const groups = new Map<ImportWarningCode, Set<string>>();
  for (const warning of bundles.flatMap((bundle) => bundle.warnings)) {
    if (!appliesTo(warning.code, scope)) continue;
    const subject = warning.detail ? `${warning.subject} (${warning.detail})` : warning.subject;
    groups.set(warning.code, (groups.get(warning.code) ?? new Set()).add(subject));
  }
  return WARNING_ORDER.filter((code) => groups.has(code)).map((code) => ({ code, subjects: [...groups.get(code)!] }));
}
