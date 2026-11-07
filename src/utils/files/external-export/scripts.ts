import { joinScripts } from "../external-import/scripts";

export type ScriptTarget = "postman" | "insomnia" | "bruno" | "hoppscotch";

type Rule = [RegExp, string];

const CT = "(?<![\\w$.])";

/** Carteiro's Jest-like matchers mapped back to Chai (Postman, Insomnia and Bruno). */
const CHAI_RULES: Rule[] = [
  [/\.toBe\((true|false)\)/g, ".to.be.$1"],
  [/\.toBe\(/g, ".to.equal("],
  [/\.toEqual\(/g, ".to.eql("],
  [/\.toContain\(/g, ".to.include("],
  [/\.toBeGreaterThanOrEqual\(/g, ".to.be.at.least("],
  [/\.toBeGreaterThan\(/g, ".to.be.above("],
  [/\.toBeLessThanOrEqual\(/g, ".to.be.at.most("],
  [/\.toBeLessThan\(/g, ".to.be.below("],
  [/\.toBeNull\(\)/g, ".to.be.null"],
  [/\.toBeUndefined\(\)/g, ".to.be.undefined"],
  [/\.toBeTruthy\(\)/g, ".to.be.ok"],
  [/\.toExist\(\)/g, ".to.exist"],
];

function postmanRules(prefix: "pm" | "insomnia"): Rule[] {
  return [
    [new RegExp(`${CT}ct\\.env\\.set\\(`, "g"), `${prefix}.environment.set(`],
    [new RegExp(`${CT}ct\\.env\\.get\\(`, "g"), `${prefix}.environment.get(`],
    [new RegExp(`${CT}response\\.status_text\\b`, "g"), `${prefix}.response.status`],
    [new RegExp(`${CT}response\\.status\\b`, "g"), `${prefix}.response.code`],
    [new RegExp(`${CT}response\\.elapsed_ms\\b`, "g"), `${prefix}.response.responseTime`],
    [new RegExp(`${CT}response\\.json\\(\\)`, "g"), `${prefix}.response.json()`],
    [new RegExp(`${CT}response\\.body\\b`, "g"), `${prefix}.response.text()`],
    [new RegExp(`${CT}response\\.headers\\b`, "g"), `${prefix}.response.headers.toObject()`],
    [new RegExp(`${CT}test\\(`, "g"), `${prefix}.test(`],
    [new RegExp(`${CT}expect\\(`, "g"), `${prefix}.expect(`],
    ...CHAI_RULES,
  ];
}

const RULES: Record<ScriptTarget, Rule[]> = {
  postman: postmanRules("pm"),
  insomnia: postmanRules("insomnia"),
  bruno: [
    [new RegExp(`${CT}ct\\.env\\.set\\(`, "g"), "bru.setEnvVar("],
    [new RegExp(`${CT}ct\\.env\\.get\\(`, "g"), "bru.getEnvVar("],
    [new RegExp(`${CT}response\\.status_text\\b`, "g"), "res.statusText"],
    [new RegExp(`${CT}response\\.status\\b`, "g"), "res.getStatus()"],
    [new RegExp(`${CT}response\\.elapsed_ms\\b`, "g"), "res.getResponseTime()"],
    [new RegExp(`${CT}response\\.json\\(\\)`, "g"), "res.getBody()"],
    [new RegExp(`${CT}response\\.body\\b`, "g"), "res.getBody()"],
    [new RegExp(`${CT}response\\.headers\\b`, "g"), "res.getHeaders()"],
    ...CHAI_RULES,
  ],
  hoppscotch: [
    [new RegExp(`${CT}ct\\.env\\.set\\(`, "g"), "pw.env.set("],
    [new RegExp(`${CT}ct\\.env\\.get\\(`, "g"), "pw.env.get("],
    [new RegExp(`${CT}response\\.status\\b(?!_)`, "g"), "pw.response.status"],
    [new RegExp(`${CT}response\\.json\\(\\)`, "g"), "pw.response.body"],
    [new RegExp(`${CT}test\\(`, "g"), "pw.test("],
    [new RegExp(`${CT}expect\\(`, "g"), "pw.expect("],
  ],
};

/**
 * Translates Carteiro's script API (`ct.env`, `response`, `test`, `expect`) to
 * the API of the target client. Calls without an equivalent are kept as-is.
 */
export function exportScript(script: string | undefined, target: ScriptTarget): string {
  const source = (script ?? "").trim();
  if (!source) return "";
  return RULES[target].reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), source);
}

/** Targets with a single after-response phase receive Carteiro's test and post-response scripts together. */
export function afterResponseScript(
  request: { testScript?: string; postRequestScript?: string },
  target: ScriptTarget,
) {
  return exportScript(joinScripts(request.testScript, request.postRequestScript), target);
}
