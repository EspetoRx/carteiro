import { ref, type Ref } from "vue";
import { useI18n } from "../../i18n";
import { showAppAlert } from "../app/useAppAlerts";
import type {
  Environment,
  EnvironmentVariable,
} from "../../types/environments/environment";
import type { Workspace } from "../../types/workspaces/workspace";
import type { Flow } from "../../types/flows/flow";
import type { Tab } from "../../types/app/tab";
import { readTextFile } from "../../utils/files/fileSystem";
import {
  completeFileSessionRecovery,
  forgetPersistedFileSession,
  pendingFileSessionRecoveries,
  registerFileSession,
  unregisterFileSessionsByOwner,
  type PersistedFileSession,
} from "./useFileSessions";
import { registerEnvironmentFileSession } from "../environments/useEnvironmentActions";
import { registerFlowFileSession } from "../flows/useFlowFileHandler";
import { registerWorkspaceFileSession } from "../workspaces/useWorkspaceFileSession";
import { registerOpenApiFileSession } from "./useOpenApiFiles";
import {
  openApiDocumentToWorkspace,
  parseOpenApiDocument,
} from "../../utils/openapi/openapi";

type RecoveredRequest = Pick<
  Partial<Tab>,
  | "name"
  | "method"
  | "url"
  | "queryParams"
  | "headerParams"
  | "auth"
  | "preRequestScript"
  | "testScript"
  | "postRequestScript"
> & {
  body?: string;
  reqBody?: string;
};

type RecoveredEnvironmentVariable = Omit<EnvironmentVariable, "id"> & {
  id?: string;
};

interface FileSessionRecoveryOptions {
  tabs: Ref<Tab[]>;
  workspaces: Ref<Workspace[]>;
  environments: Ref<Environment[]>;
  addNewTab: (overrides?: Partial<Tab>) => Tab;
  closeTab: (tabId: string) => void;
  openFlow: (flowId: string) => void;
  deleteEnvironment: (environmentId: string) => void;
  removeWorkspaceFromMemory: (workspaceId: string) => boolean;
}

export function useFileSessionRecovery({
  tabs,
  workspaces,
  environments,
  addNewTab,
  closeTab,
  openFlow,
  deleteEnvironment,
  removeWorkspaceFromMemory,
}: FileSessionRecoveryOptions) {
  const { t } = useI18n();
  const fileRecoveryIssues = ref<PersistedFileSession[]>([]);

  function registerRecoveredRequestSession(
    session: PersistedFileSession,
    recoveredTabs: Tab[],
  ) {
    registerFileSession({
      id: session.id,
      path: session.path,
      kind: "request",
      autoSave: session.autoSave,
      relatedIds: recoveredTabs.map((tab) => tab.id),
      isOpen: () => recoveredTabs.some((tab) => tabs.value.includes(tab)),
      removeFromMemory: () => {
        recoveredTabs.forEach((tab) => closeTab(tab.id));
      },
      source: () =>
        recoveredTabs.map((tab) => ({
          name: tab.name,
          method: tab.method,
          url: tab.url,
          queryParams: tab.queryParams,
          headerParams: tab.headerParams,
          auth: tab.auth,
          body: tab.reqBody,
          preRequestScript: tab.preRequestScript,
          testScript: tab.testScript,
          postRequestScript: tab.postRequestScript,
        })),
      serialize: () => {
        const requests = recoveredTabs.map((tab) => ({
          name: tab.name,
          method: tab.method,
          url: tab.url,
          queryParams: tab.queryParams,
          headerParams: tab.headerParams,
          auth: tab.auth,
          body: tab.reqBody,
          preRequestScript: tab.preRequestScript || "",
          testScript: tab.testScript || "",
          postRequestScript: tab.postRequestScript || "",
        }));
        return JSON.stringify(
          requests.length === 1
            ? {
                version: "1.0",
                savedAt: new Date().toISOString(),
                name: requests[0].name,
                request: requests[0],
              }
            : { version: "1.0", savedAt: new Date().toISOString(), requests },
          null,
          2,
        );
      },
    });
  }

  function removeRecoveredFlow(session: PersistedFileSession) {
    const workspace = workspaces.value.find(
      (item) => item.id === session.workspaceId,
    );
    if (workspace) {
      workspace.flows = workspace.flows?.filter(
        (flow) => flow.id !== session.entityId,
      );
    }
    tabs.value
      .filter((tab) => tab.flowId === session.entityId)
      .forEach((tab) => closeTab(tab.id));
    if (session.entityId) unregisterFileSessionsByOwner(session.entityId);
  }

  function discardRecoveredStructure(session: PersistedFileSession) {
    if (session.kind === "request") {
      session.relatedIds?.forEach((id) => closeTab(id));
    } else if (
      (session.kind === "workspace" || session.kind === "openapi") &&
      session.entityId
    ) {
      if (!removeWorkspaceFromMemory(session.entityId)) {
        showAppAlert(t("workspace.alert.removeMemory"));
        return false;
      }
    } else if (session.kind === "environment" && session.entityId) {
      deleteEnvironment(session.entityId);
    } else if (session.kind === "flow") {
      removeRecoveredFlow(session);
    }
    forgetPersistedFileSession(session.id);
    fileRecoveryIssues.value = fileRecoveryIssues.value.filter(
      (item) => item.id !== session.id,
    );
    return true;
  }

  function keepRecoveredStructure(session: PersistedFileSession) {
    forgetPersistedFileSession(session.id);
    fileRecoveryIssues.value = fileRecoveryIssues.value.filter(
      (item) => item.id !== session.id,
    );
  }

  async function restorePersistedFileSessions() {
    if (!pendingFileSessionRecoveries.value.length) return;

    for (const session of [...pendingFileSessionRecoveries.value]) {
      try {
        const fileContent = await readTextFile(session.path);
        const fileData =
          session.kind === "openapi"
            ? parseOpenApiDocument(fileContent)
            : JSON.parse(fileContent);

        if (session.kind === "request") {
          const fileRequests: RecoveredRequest[] = Array.isArray(
            fileData.requests,
          )
            ? fileData.requests
            : fileData.request
              ? [fileData.request]
              : [];
          if (!fileRequests.length) throw new Error("Request file is empty.");
          let recoveredTabs: Tab[] = (session.relatedIds || [])
            .map((id) => tabs.value.find((tab) => tab.id === id))
            .filter((tab): tab is Tab => Boolean(tab));
          if (!recoveredTabs.length) {
            recoveredTabs = fileRequests.map((request) =>
              addNewTab({
                name: request.name || fileData.name || "Recovered Request",
                method: request.method || "GET",
                url: request.url || "",
                queryParams: request.queryParams || [],
                headerParams: request.headerParams || [],
                auth: request.auth || { type: "none" },
                reqBody: request.body || "",
                preRequestScript: request.preRequestScript || "",
                testScript: request.testScript || "",
                postRequestScript: request.postRequestScript || "",
              }),
            );
          }
          registerRecoveredRequestSession(session, recoveredTabs);
        } else if (session.kind === "workspace") {
          if (
            !fileData.name ||
            !Array.isArray(fileData.folders) ||
            !Array.isArray(fileData.requests)
          ) {
            throw new Error("Workspace file is invalid.");
          }
          let workspace = workspaces.value.find(
            (item) => item.id === session.entityId,
          );
          if (!workspace) {
            if (!session.entityId)
              throw new Error("Workspace identity is missing.");
            const recoveredWorkspace: Workspace = {
              ...fileData,
              id: session.entityId,
              environments: Array.isArray(fileData.environments)
                ? fileData.environments
                : [],
              flows: Array.isArray(fileData.flows) ? fileData.flows : [],
            };
            workspaces.value.push(recoveredWorkspace);
            workspace = recoveredWorkspace;
          }
          if (!workspace) throw new Error("Workspace could not be recovered.");
          registerWorkspaceFileSession(
            workspace,
            session.path,
            session.autoSave,
            () => removeWorkspaceFromMemory(workspace.id),
          );
        } else if (session.kind === "openapi") {
          if (!session.entityId)
            throw new Error("OpenAPI workspace identity is missing.");
          const incoming = openApiDocumentToWorkspace(
            fileData,
            session.path.split(/[/\\]/).pop() || "openapi.json",
          );
          let workspace = workspaces.value.find(
            (item) => item.id === session.entityId,
          );
          if (!workspace) {
            incoming.id = session.entityId;
            workspaces.value.push(incoming);
            workspace = incoming;
          }
          registerOpenApiFileSession(
            workspace,
            session.path,
            session.autoSave,
            () => removeWorkspaceFromMemory(workspace!.id),
          );
        } else if (session.kind === "environment") {
          if (!fileData.name || !Array.isArray(fileData.variables)) {
            throw new Error("Environment file is invalid.");
          }
          let environment = environments.value.find(
            (item) => item.id === session.entityId,
          );
          if (!environment) {
            if (!session.entityId)
              throw new Error("Environment identity is missing.");
            environment = {
              id: session.entityId,
              name: fileData.name,
              variables: (
                fileData.variables as RecoveredEnvironmentVariable[]
              ).map((variable, index) => ({
                ...variable,
                id: variable.id || `recovered-variable-${index}`,
              })),
            };
            environments.value.push(environment);
          }
          if (!environment)
            throw new Error("Environment could not be recovered.");
          registerEnvironmentFileSession(
            environment,
            session.path,
            session.autoSave,
          );
        } else {
          if (
            !fileData.id ||
            !fileData.name ||
            !Array.isArray(fileData.steps)
          ) {
            throw new Error("Flow file is invalid.");
          }
          let workspace = workspaces.value.find(
            (item) => item.id === session.workspaceId,
          );
          if (!workspace) {
            workspace = workspaces.value.find((item) =>
              item.flows?.some((flow) => flow.id === session.entityId),
            );
          }
          if (!workspace) throw new Error("Flow workspace is not available.");
          let flow: Flow | undefined = workspace.flows?.find(
            (item) => item.id === session.entityId,
          );
          if (!flow) {
            if (!session.entityId) throw new Error("Flow identity is missing.");
            const recoveredFlow: Flow = {
              ...fileData,
              id: session.entityId,
            };
            workspace.flows = [...(workspace.flows || []), recoveredFlow];
            flow = recoveredFlow;
          }
          if (!flow) throw new Error("Flow could not be recovered.");
          registerFlowFileSession(
            flow,
            session.path,
            session.autoSave,
            () => removeRecoveredFlow(session),
            workspace.id,
          );
          if (!tabs.value.some((tab) => tab.flowId === flow.id)) {
            openFlow(flow.id);
          }
        }

        completeFileSessionRecovery(session.id);
      } catch (error) {
        console.warn(`Unable to restore file session ${session.path}:`, error);
        fileRecoveryIssues.value.push(session);
      }
    }
  }

  return {
    fileRecoveryIssues,
    restorePersistedFileSessions,
    keepRecoveredStructure,
    discardRecoveredStructure,
  };
}
