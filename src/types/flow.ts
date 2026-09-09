/* src/types/flow.ts */
import type { HttpResponsePayload } from "./http";
import type { TestRunResult } from "./tests";

export interface FlowStep {
  id: string;
  requestId: string;
  delayMs: number;
  preRequestScript: string;
  testScript: string;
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
}

export interface FlowRun {
  flowId: string;
  status: "idle" | "running" | "paused" | "completed" | "stopped" | "error";
  currentStepId?: string;
  results: FlowStepResult[];
}
