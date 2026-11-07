import type { FlowRun, FlowStepResult } from "../../types/flows/flow";
import type { Workspace } from "../../types/workspaces/workspace";

export interface FlowResultFilters {
  search: string;
  outcome: "all" | "success" | "failure" | "tests-failed";
  status: string;
}
export type IndexedFlowResult = FlowStepResult & { repeatIndex: number; resultIndex: number };
export const resultAssertions = (result: FlowStepResult) => [
  ...(result.testResult?.assertions || []), ...(result.postRequestResult?.assertions || []),
];
export function failedFlowResult(result: FlowStepResult) {
  return !!(result.error || (result.response && result.response.status >= 400)
    || result.testResult?.error || result.postRequestResult?.error
    || resultAssertions(result).some(assertion => !assertion.passed));
}
export function indexFlowResults(results: FlowStepResult[]): IndexedFlowResult[] {
  const counts = new Map<string, number>();
  return results.map((result, resultIndex) => {
    const repeatIndex = (counts.get(result.stepId) || 0) + 1;
    counts.set(result.stepId, repeatIndex);
    return { ...result, repeatIndex, resultIndex };
  });
}
export function filterFlowResults(results: IndexedFlowResult[], workspace: Workspace, filters: FlowResultFilters) {
  const search = filters.search.trim().toLocaleLowerCase();
  return results.filter(result => {
    const testsFailed = !!(result.testResult?.error || result.postRequestResult?.error
      || resultAssertions(result).some(assertion => !assertion.passed));
    if (filters.outcome === "success" && failedFlowResult(result)) return false;
    if (filters.outcome === "failure" && !failedFlowResult(result)) return false;
    if (filters.outcome === "tests-failed" && !testsFailed) return false;
    if (filters.status === "network" && result.response) return false;
    if (filters.status !== "all" && filters.status !== "network"
      && Math.floor((result.response?.status || 0) / 100).toString() !== filters.status) return false;
    const request = workspace.requests.find(item => item.id === result.requestId);
    return !search || [request?.name, request?.url, request?.method, result.stepId, result.error,
      result.testResult?.error, result.postRequestResult?.error, ...result.postRequestResult?.logs || [],
      ...resultAssertions(result).flatMap(assertion => [assertion.name, assertion.message]),
    ].filter(Boolean).join(" ").toLocaleLowerCase().includes(search);
  });
}
export function flowResultReport(run: FlowRun, workspace: Workspace, results: IndexedFlowResult[], filters: FlowResultFilters) {
  return {
    schemaVersion: 1,
    flowId: run.flowId,
    flowName: workspace.flows?.find(flow => flow.id === run.flowId)?.name || run.flowId,
    runId: run.runId,
    status: run.status,
    exportedAt: new Date().toISOString(),
    filters: { ...filters },
    totalResults: run.results.length,
    matchedResults: results.length,
    results: results.map(result => {
      const request = workspace.requests.find(item => item.id === result.requestId);
      return { ...result, requestName: request?.name, method: request?.method, url: request?.url };
    }),
  };
}
function csvCell(value: unknown) {
  let text = value == null ? "" : String(value);
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
export function flowReportCsv(report: ReturnType<typeof flowResultReport>) {
  const columns = ["result", "stepId", "repeat", "request", "method", "url", "status", "durationMs", "outcome", "passed", "failed", "error", "assertions", "logs"];
  return [columns, ...report.results.map(result => {
    const assertions = resultAssertions(result);
    return [
      result.resultIndex + 1, result.stepId, result.repeatIndex, result.requestName, result.method, result.url,
      result.response?.status, result.durationMs, failedFlowResult(result) ? "failure" : "success",
      assertions.filter(assertion => assertion.passed).length, assertions.filter(assertion => !assertion.passed).length,
      [result.error, result.testResult?.error, result.postRequestResult?.error].filter(Boolean).join("\n"),
      assertions.map(assertion => `${assertion.passed ? "PASS" : "FAIL"}: ${assertion.name}${assertion.message ? `: ${assertion.message}` : ""}`).join("\n"),
      result.postRequestResult?.logs.join("\n"),
    ];
  })].map(row => row.map(csvCell).join(",")).join("\r\n");
}
