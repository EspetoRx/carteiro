/* src/types/flows/flow.ts */
import type { HttpResponsePayload } from "../requests/http";
import type { PostRequestScriptResult, TestRunResult } from "../requests/tests";

export interface FlowStep {
  id: string;
  requestId: string;
  delayMs: number;
  repeat?: number;
  preRequestScript: string;
  testScript: string;
  postRequestScript?: string;
}

export interface Flow {
  id: string;
  name: string;
  globalDelayMs: number;
  steps: FlowStep[];
  createdAt: number;
  updatedAt: number;
  lastRun?: any; // Adicione esta linha para salvar o último resultado da execução
}

export interface FlowStepResult {
  stepId: string;
  requestId: string;
  response?: HttpResponsePayload;
  error?: string;
  durationMs: number;
  testResult?: TestRunResult;
  postRequestResult?: PostRequestScriptResult;
}

export interface FlowRun {
  flowId: string;
  runId?: string;
  status: "idle" | "running" | "paused" | "completed" | "stopped" | "error";
  currentStepId?: string;
  results: FlowStepResult[];
}
