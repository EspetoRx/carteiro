import type { HttpResponsePayload } from "./http";
import type { PostRequestScriptResult, TestRunResult } from "./tests";
export type ResponsePanelProps = {
  response: HttpResponsePayload | null;
  error: string | null;
  testResult: TestRunResult | null;
  postRequestResult: PostRequestScriptResult | null;
};
export type ResponseTab = "body" | "preview" | "headers" | "tests" | "script-output";
