import type { HttpResponsePayload } from "./http";
import type { PostRequestScriptResult, TestRunResult } from "./tests";
import type { ResponseExecution } from "./execution";
export type ResponsePanelProps = {
  loading?: boolean;
  response: HttpResponsePayload | null;
  error: string | null;
  testResult: TestRunResult | null;
  postRequestResult: PostRequestScriptResult | null;
  executions?: ResponseExecution[];
  executionId?: string;
};
export type ResponseTab = "body" | "preview" | "headers" | "tests" | "script-output";
