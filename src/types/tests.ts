export interface TestAssertion {
  name: string;
  passed: boolean;
  message?: string;
}

export interface TestRunResult {
  assertions: TestAssertion[];
  durationMs: number;
  error?: string;
}

export interface PostRequestScriptResult extends TestRunResult {
  logs: string[];
}
