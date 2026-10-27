import type { Tab } from "../../types/app/tab";
import type { CodeLanguage } from "../../types/requests/codeGeneration";
import { generateTargetSnippet } from "./code-generators/target";

export function generateCodeSnippet(
  tab: Tab,
  lang: CodeLanguage,
  resolveFn?: (v: string) => string,
): string {
  return generateTargetSnippet(tab, lang, resolveFn);
}
export type { CodeLanguage, CodeRequest, FlowCodeRequest } from "../../types/requests/codeGeneration";
export { generateFlowCodeSnippet } from "./code-generators/flow";
export { getEffectiveHeaders } from "./code-generators/request";
export { generateAxios, generateCurl, generateFetch, generatePython } from "./code-generators/standard";
export { CODE_TARGETS } from "./code-generators/targets";
