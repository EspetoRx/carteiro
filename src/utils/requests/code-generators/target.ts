import type { CodeLanguage, CodeRequest } from "../../../types/requests/codeGeneration";
import { createSnippetContext } from "./context";
import { generateJvmSnippet } from "./jvm";
import { generateNativeSnippet } from "./native";
import { generateScriptingSnippet } from "./scripting";
import { generateCurl } from "./standard";
import { generateWebSnippet } from "./web";

export function generateTargetSnippet(request: CodeRequest, target: CodeLanguage, resolveFn?: (v: string) => string): string {
  const context = createSnippetContext(request, resolveFn);
  return generateWebSnippet(target, context)
    ?? generateJvmSnippet(target, context)
    ?? generateScriptingSnippet(target, context)
    ?? generateNativeSnippet(target, context)
    ?? generateCurl(request, resolveFn);
}
