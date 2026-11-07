import type { ScriptDialect } from "./types";

export type ScriptTranslationStatus = "empty" | "converted" | "partial" | "commented";

export interface ScriptTranslation {
  script: string;
  status: ScriptTranslationStatus;
}

type Rule = [RegExp, string];

const DIALECT_LABELS: Record<ScriptDialect, string> = {
  postman: "Postman",
  insomnia: "Insomnia",
  bruno: "Bruno",
  hoppscotch: "Hoppscotch",
};

export const UNSUPPORTED_SCRIPT_MARKER = "// [Carteiro] unsupported: ";

const PM = "(?<![\\w$.])(?:pm|insomnia)";
const PM_VARIABLES = "(?:environment|variables|globals|collectionVariables|baseEnvironment|iterationData)";

const POSTMAN_RULES: Rule[] = [
  [new RegExp(`${PM}\\.${PM_VARIABLES}\\.set\\(`, "g"), "ct.env.set("],
  [new RegExp(`${PM}\\.${PM_VARIABLES}\\.(?:get|replaceIn)\\(`, "g"), "ct.env.get("],
  [new RegExp(`${PM}\\.test\\(`, "g"), "test("],
  [new RegExp(`${PM}\\.expect\\(`, "g"), "expect("],
  [new RegExp(`${PM}\\.response\\.to\\.have\\.status\\(([^()]*)\\)`, "g"), "expect(response.status).toBe($1)"],
  [new RegExp(`${PM}\\.response\\.json\\(\\)`, "g"), "response.json()"],
  [new RegExp(`${PM}\\.response\\.text\\(\\)`, "g"), "response.body"],
  [new RegExp(`${PM}\\.response\\.code\\b`, "g"), "response.status"],
  [new RegExp(`${PM}\\.response\\.status\\b`, "g"), "response.status_text"],
  [new RegExp(`${PM}\\.response\\.responseTime\\b`, "g"), "response.elapsed_ms"],
  [new RegExp(`${PM}\\.response\\.headers\\.get\\(([^()]*)\\)`, "g"), "response.headers[String($1).toLowerCase()]"],
  [new RegExp(`${PM}\\.response\\.headers\\.toObject\\(\\)`, "g"), "response.headers"],
];

const RES = "(?<![\\w$.])res";
const BRUNO_RULES: Rule[] = [
  [/(?<![\w$.])bru\.(?:setEnvVar|setVar|setGlobalEnvVar)\(/g, "ct.env.set("],
  [/(?<![\w$.])bru\.(?:getEnvVar|getVar|getGlobalEnvVar|getRequestVar|interpolate)\(/g, "ct.env.get("],
  [new RegExp(`${RES}\\.getBody\\(\\)`, "g"), "response.json()"],
  [new RegExp(`${RES}\\.body\\b`, "g"), "response.json()"],
  [new RegExp(`${RES}\\.(?:getStatus\\(\\)|status\\b)`, "g"), "response.status"],
  [new RegExp(`${RES}\\.(?:getStatusText\\(\\)|statusText\\b)`, "g"), "response.status_text"],
  [new RegExp(`${RES}\\.(?:getResponseTime\\(\\)|responseTime\\b)`, "g"), "response.elapsed_ms"],
  [new RegExp(`${RES}\\.getHeader\\(([^()]*)\\)`, "g"), "response.headers[String($1).toLowerCase()]"],
  [new RegExp(`${RES}\\.(?:getHeaders\\(\\)|headers\\b)`, "g"), "response.headers"],
];

const HOPPSCOTCH_RULES: Rule[] = [
  [/(?<![\w$.])pw\.env\.set\(/g, "ct.env.set("],
  [/(?<![\w$.])pw\.env\.(?:get|getResolve|resolve)\(/g, "ct.env.get("],
  [/(?<![\w$.])pw\.test\(/g, "test("],
  [/(?<![\w$.])pw\.expect\(/g, "expect("],
  [/(?<![\w$.])pw\.response\.status\b/g, "response.status"],
  [/(?<![\w$.])pw\.response\.body\b/g, "response.json()"],
];

/** Chai assertions (Postman, Insomnia, Bruno) mapped to Carteiro's Jest-like `expect`. */
const CHAI_RULES: Rule[] = [
  [/\.to\.(?:be\.)?(?:equal|equals|eq)\(/g, ".toBe("],
  [/\.to\.(?:deep\.equal|eql)\(/g, ".toEqual("],
  [/\.to\.(?:include|contain|have\.string)\(/g, ".toContain("],
  [/\.to\.be\.(?:above|greaterThan|gt)\(/g, ".toBeGreaterThan("],
  [/\.to\.be\.(?:below|lessThan|lt)\(/g, ".toBeLessThan("],
  [/\.to\.be\.(?:at\.least|gte)\(/g, ".toBeGreaterThanOrEqual("],
  [/\.to\.be\.(?:at\.most|lte)\(/g, ".toBeLessThanOrEqual("],
  [/\.to\.be\.(true|false)\b/g, ".toBe($1)"],
  [/\.to\.be\.null\b/g, ".toBeNull()"],
  [/\.to\.be\.undefined\b/g, ".toBeUndefined()"],
  [/\.to\.exist\b/g, ".toExist()"],
  [/\.to\.be\.ok\b/g, ".toBeTruthy()"],
];

const RULES: Record<ScriptDialect, Rule[]> = {
  postman: [...POSTMAN_RULES, ...CHAI_RULES],
  insomnia: [...POSTMAN_RULES, ...CHAI_RULES],
  bruno: [...BRUNO_RULES, ...CHAI_RULES],
  hoppscotch: HOPPSCOTCH_RULES,
};

/** APIs that remain after the translation and have no equivalent in Carteiro. */
const FOREIGN_API =
  /(?<![\w$.])(?:pm|postman|insomnia|bru|req|res|pw|hopp)\.|(?<![\w$.])(?:require\s*\(|responseBody\b|responseCode\b|responseHeaders\b|tests\[)|\.(?:to|not)\.|\.not\b/;

const SUPPORTED_MATCHERS = new Set([
  "toBe", "toBeCloseTo", "toBeDefined", "toEqual", "toContain", "toBeTruthy", "toBeFalsy",
  "toBeGreaterThan", "toBeGreaterThanOrEqual", "toBeInstanceOf", "toBeLessThan",
  "toBeLessThanOrEqual", "toBeNaN", "toBeNull", "toExist", "toBeUndefined",
]);

function usesUnsupportedApi(line: string) {
  if (FOREIGN_API.test(line)) return true;
  return [...line.matchAll(/\.(to[A-Z]\w*)\(/g)].some(([, matcher]) => !SUPPORTED_MATCHERS.has(matcher));
}

function isCommentOnly(line: string) {
  const trimmed = line.trim();
  return !trimmed || trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*");
}

function hasValidSyntax(script: string) {
  try {
    // Only compiles the script, mirroring how the request runner wraps it; nothing is executed.
    new Function("response", "test", "expect", "ct", "assert", "console", `"use strict";\n${script}`);
    return true;
  } catch {
    return false;
  }
}

function commentAll(script: string, dialect: ScriptDialect) {
  return [
    `// [Carteiro] Imported from ${DIALECT_LABELS[dialect]}. This script could not be converted automatically;`,
    "// adapt it to the ct.* API (ct.env.get/set, response, test, expect) and remove the comments.",
    ...script.split("\n").map((line) => `// ${line}`),
  ].join("\n");
}

/**
 * Translates the most common calls of other API clients to Carteiro's script API.
 * Lines that still use an unsupported API are commented out; scripts that would
 * not compile afterwards are fully commented, so an imported script never
 * blocks a request because of a syntax error.
 */
export function translateScript(source: string | undefined, dialect: ScriptDialect): ScriptTranslation {
  const original = (source ?? "").replace(/\r\n?/g, "\n").trim();
  if (!original) return { script: "", status: "empty" };
  let commented = 0;
  const lines = original.split("\n").map((line) => {
    const translated = RULES[dialect].reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), line);
    if (isCommentOnly(translated) || !usesUnsupportedApi(translated)) return translated;
    commented += 1;
    return `${UNSUPPORTED_SCRIPT_MARKER}${translated.trimStart()}`;
  });
  const script = lines.join("\n");
  if (!hasValidSyntax(script)) return { script: commentAll(original, dialect), status: "commented" };
  if (!commented) return { script, status: "converted" };
  return {
    script: [
      `// [Carteiro] Imported from ${DIALECT_LABELS[dialect]}. Lines marked "unsupported" have no Carteiro equivalent.`,
      script,
    ].join("\n"),
    status: "partial",
  };
}

/** Joins inherited scripts (collection → folder → request), skipping empty parts. */
export function joinScripts(...parts: Array<string | undefined>) {
  return parts.map((part) => (part ?? "").trim()).filter(Boolean).join("\n\n");
}
