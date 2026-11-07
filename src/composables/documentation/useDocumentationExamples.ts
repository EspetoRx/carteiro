import type { Ref } from "vue";
import { useI18n } from "../../i18n";
import { showAppAlert } from "../app/useAppAlerts";
import type { Flow } from "../../types/flows/flow";
import type { Environment } from "../../types/environments/environment";
import type { Workspace } from "../../types/workspaces/workspace";
import type { Tab } from "../../types/app/tab";

interface DocumentationExamplesOptions {
  workspaces: Ref<Workspace[]>;
  environments: Ref<Environment[]>;
  activeWorkspaceId: Ref<string>;
  addNewTab: (overrides?: Partial<Tab>) => Tab;
  handleWorkspaceImport: (workspace: Workspace) => Promise<Workspace | null>;
  importEnvironment: (
    parsedData: unknown,
    customName?: string,
  ) => Promise<Environment | null>;
  openEnvironmentVariables: (environmentId: string) => void;
  openFlow: (flowId: string) => void;
}

export function useDocumentationExamples({
  workspaces,
  environments,
  activeWorkspaceId,
  addNewTab,
  handleWorkspaceImport,
  importEnvironment,
  openEnvironmentVariables,
  openFlow,
}: DocumentationExamplesOptions) {
  const { t } = useI18n();

  function uniqueEnvironmentCopyName(name: string) {
    const baseName = `${name.trim() || "Imported Environment"} Copy`;
    let candidate = baseName;
    let suffix = 2;
    const existingNames = new Set(
      environments.value.map((environment) =>
        environment.name.trim().toLowerCase(),
      ),
    );
    while (existingNames.has(candidate.toLowerCase())) {
      candidate = `${baseName} ${suffix}`;
      suffix += 1;
    }
    return candidate;
  }

  async function openDocumentationFileCopy(payload: {
    fileName: string;
    contents: string;
    dependencyWorkspaceContents?: string;
  }) {
    try {
      const parsed = JSON.parse(payload.contents);
      const extension = payload.fileName.split(".").pop()?.toLowerCase();

      if (extension === "creq") {
        const requests = Array.isArray(parsed?.requests)
          ? parsed.requests
          : parsed?.request
            ? [parsed.request]
            : [];
        if (
          !requests.length ||
          requests.some(
            (request: unknown) =>
              !request ||
              typeof request !== "object" ||
              !("method" in request) ||
              typeof request.method !== "string" ||
              !("url" in request) ||
              typeof request.url !== "string",
          )
        ) {
          throw new Error("The request example does not contain valid requests.");
        }

        for (const request of requests) {
          addNewTab({
            name: request.name || parsed.name || "Example Request",
            method: request.method || "GET",
            protocol: request.protocol || "http",
            workspaceId: activeWorkspaceId.value,
            protocolConfig: request.protocolConfig
              ? JSON.parse(JSON.stringify(request.protocolConfig))
              : undefined,
            url: request.url || "",
            queryParams: request.queryParams
              ? JSON.parse(JSON.stringify(request.queryParams))
              : [],
            headerParams: request.headerParams
              ? JSON.parse(JSON.stringify(request.headerParams))
              : [],
            auth: request.auth
              ? JSON.parse(JSON.stringify(request.auth))
              : { type: "none" },
            reqBody: request.body || request.reqBody || "",
            preRequestScript: request.preRequestScript || "",
            testScript: request.testScript || "",
            postRequestScript: request.postRequestScript || "",
          });
        }
        return;
      }

      if (extension === "cwsk") {
        if (
          !parsed?.name ||
          !Array.isArray(parsed.folders) ||
          !Array.isArray(parsed.requests)
        ) {
          throw new Error("The workspace example is invalid.");
        }
        await handleWorkspaceImport({
          ...parsed,
          environments: Array.isArray(parsed.environments)
            ? parsed.environments
            : [],
          flows: Array.isArray(parsed.flows) ? parsed.flows : [],
        } as Workspace);
        return;
      }

      if (extension === "cenv") {
        if (!parsed || typeof parsed !== "object") {
          throw new Error("The environment example is invalid.");
        }
        const environment = await importEnvironment(
          parsed,
          uniqueEnvironmentCopyName(parsed.name || "Example Environment"),
        );
        if (!environment) {
          throw new Error("The environment example could not be imported.");
        }
        openEnvironmentVariables(environment.id);
        return;
      }

      if (extension === "cflw" || extension === "cflow") {
        if (
          !parsed?.name ||
          !Array.isArray(parsed.steps) ||
          !parsed.steps.every((step: unknown) => {
            if (!step || typeof step !== "object") return false;
            const candidate = step as { id?: unknown; requestId?: unknown };
            return (
              typeof candidate.id === "string" &&
              typeof candidate.requestId === "string"
            );
          })
        ) {
          throw new Error("The flow example is invalid.");
        }
        let workspace = workspaces.value.find(
          (item) => item.id === activeWorkspaceId.value,
        );
        if (!workspace) throw new Error("No active workspace is available.");
        const containsFlowRequests = (candidate: Workspace) =>
          parsed.steps.every((step: { requestId: string }) =>
            candidate.requests.some((request) => request.id === step.requestId),
          );
        if (!containsFlowRequests(workspace)) {
          const existingWorkspace = workspaces.value.find(containsFlowRequests);
          if (existingWorkspace) {
            workspace = existingWorkspace;
            activeWorkspaceId.value = workspace.id;
          } else if (payload.dependencyWorkspaceContents) {
            const dependencyWorkspace = JSON.parse(
              payload.dependencyWorkspaceContents,
            );
            if (
              !dependencyWorkspace.name ||
              !Array.isArray(dependencyWorkspace.requests) ||
              !Array.isArray(dependencyWorkspace.folders) ||
              !containsFlowRequests(dependencyWorkspace)
            ) {
              throw new Error("The flow dependency workspace is invalid.");
            }
            const imported = await handleWorkspaceImport(dependencyWorkspace);
            if (!imported) return;
            workspace = imported;
          } else {
            throw new Error(
              "Import the Flow Runner protocol tests workspace before opening this flow.",
            );
          }
        }
        const existingFlow = workspace.flows?.find(
          (flow) => flow.id === parsed.id,
        );
        if (existingFlow) {
          openFlow(existingFlow.id);
          return;
        }
        const flow: Flow = {
          ...parsed,
          id: `flow-example-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: `${parsed.name} (Example)`,
          updatedAt: Date.now(),
        };
        workspace.flows = [...(workspace.flows || []), flow];
        openFlow(flow.id);
        return;
      }

      throw new Error(`Unsupported documentation file: ${payload.fileName}`);
    } catch (error) {
      console.error("Unable to open a documentation example copy.", error);
      showAppAlert(
        t("docs.alert.openExample", {
          error: error instanceof Error
            ? error.message
            : String(error),
        }),
      );
    }
  }

  return { openDocumentationFileCopy };
}
