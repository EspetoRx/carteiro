import type { HttpResponsePayload } from "./http";
import type { PostRequestScriptResult, TestRunResult } from "./tests";

export interface ResponseExecution {
  id: string;
  label: string;
  timestamp: number;
  response: HttpResponsePayload;
  testResult?: TestRunResult | null;
  postRequestResult?: PostRequestScriptResult | null;
}
