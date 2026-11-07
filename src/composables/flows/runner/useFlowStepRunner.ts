import type { Flow, FlowStep } from "../../../types/flows/flow";
import type { Workspace } from "../../../types/workspaces/workspace";
import { useEnvironments } from "../../environments/useEnvironments";
import { useHistory } from "../../history/useHistory";
import {
  runPostRequestScript,
  runPreRequestScript,
  runTests,
  type TestContext,
} from "../../requests/useTestRunner";
import { useI18n } from "../../../i18n";
import { useFlowRequests } from "./useFlowRequests";

export function useFlowStepRunner() {
  const { t } = useI18n();
  const { addHistoryItem } = useHistory();
  const { resolveVariables, getEnvironmentVariable, setEnvironmentVariable } = useEnvironments();
  const { sendRequest } = useFlowRequests(resolveVariables);
  const ct: TestContext = {
    env: { get: getEnvironmentVariable, set: setEnvironmentVariable },
  };

  async function runStep(step: FlowStep, workspace: Workspace, flow: Flow) {
    const request = workspace.requests.find(
      (item) => item.id === step.requestId,
    );
    const startedAt = performance.now();
    if (!request) {
      return {
        stepId: step.id,
        requestId: step.requestId,
        error: t("flow.runner.requestMissing"),
        durationMs: 0,
      };
    }

    const testScript = step.testScript.trim()
      ? step.testScript
      : request.testScript || "";
    const postRequestScript = step.postRequestScript?.trim()
      ? step.postRequestScript
      : request.postRequestScript || "";

    const preError = step.preRequestScript.trim()
      ? runPreRequestScript(step.preRequestScript, ct)
      : undefined;
    if (preError) {
      return {
        stepId: step.id,
        requestId: step.requestId,
        error: t("flow.runner.preRequestError", { error: preError }),
        durationMs: performance.now() - startedAt,
      };
    }

    try {
      const response = await sendRequest(request);
      addHistoryItem({
        id: `hist-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        method: request.method,
        url: request.url,
        protocol: request.protocol,
        title: request.name || request.url || "Untitled request",
        flowId: flow.id,
        flowName: flow.name,
        timestamp: Date.now(),
        status: response.status,
        duration: response.elapsed_ms,
        reqBody: request.reqBody || "",
        queryParams: JSON.parse(JSON.stringify(request.queryParams || [])),
        headerParams: JSON.parse(JSON.stringify(request.headerParams || [])),
        auth: request.auth
          ? JSON.parse(JSON.stringify(request.auth))
          : { type: "none" },
      });
      return {
        stepId: step.id,
        requestId: step.requestId,
        response,
        postRequestResult: postRequestScript.trim()
          ? runPostRequestScript(postRequestScript, response, ct)
          : undefined,
        testResult: testScript.trim()
          ? runTests(testScript, response, ct)
          : undefined,
        durationMs: performance.now() - startedAt,
      };
    } catch (error) {
      addHistoryItem({
        id: `hist-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        method: request.method,
        url: request.url,
        protocol: request.protocol,
        title: request.name || request.url || "Untitled request",
        flowId: flow.id,
        flowName: flow.name,
        timestamp: Date.now(),
        reqBody: request.reqBody || "",
        queryParams: JSON.parse(JSON.stringify(request.queryParams || [])),
        headerParams: JSON.parse(JSON.stringify(request.headerParams || [])),
        auth: request.auth
          ? JSON.parse(JSON.stringify(request.auth))
          : { type: "none" },
      });
      return {
        stepId: step.id,
        requestId: step.requestId,
        error: String(error),
        durationMs: performance.now() - startedAt,
      };
    }
  }

  return { runStep };
}
