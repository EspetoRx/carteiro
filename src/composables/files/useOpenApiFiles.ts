import type { Ref } from "vue";
import type { Tab } from "../../types/app/tab";
import type { Workspace } from "../../types/workspaces/workspace";
import { useI18n } from "../../i18n";
import { showAppAlert } from "../app/useAppAlerts";
import {
  ask,
  open,
  readTextFile,
  save,
  writeTextFile,
} from "../../utils/files/fileSystem";
import {
  askFileAutoSave,
  performFileOperation,
  registerFileSession,
  rejectIfFileAlreadyOpen,
} from "./useFileSessions";
import {
  findCredentialValues,
  redactCredentialValues,
} from "../../utils/security/credentialProtection";
import {
  openApiDocumentToWorkspace,
  parseOpenApiDocument,
  sanitizeOpenApiDocument,
  serializeOpenApiDocument,
  syncSavedRequestToTab,
  updateWorkspaceFromOpenApi,
  workspaceToOpenApiDocument,
} from "../../utils/openapi/openapi";

interface OpenApiFileOptions {
  workspaces: Ref<Workspace[]>;
  tabs: Ref<Tab[]>;
  activeWorkspaceId: Ref<string>;
  removeWorkspaceFromMemory?: (workspaceId: string) => boolean;
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function fileName(path: string) {
  return path.split(/[/\\]/).pop() || "openapi.json";
}

function uniqueWorkspaceName(name: string, workspaces: Workspace[]) {
  const existing = new Set(
    workspaces.map((workspace) => workspace.name.toLocaleLowerCase()),
  );
  if (!existing.has(name.toLocaleLowerCase())) return name;
  let suffix = 2;
  while (existing.has(`${name} (${suffix})`.toLocaleLowerCase())) suffix += 1;
  return `${name} (${suffix})`;
}

function normalizeTitle(title: string) {
  return title.trim().toLocaleLowerCase();
}

export function registerOpenApiFileSession(
  workspace: Workspace,
  path: string,
  autoSave: boolean,
  removeFromMemory?: () => boolean | void,
) {
  registerFileSession({
    id: `openapi:${workspace.id}`,
    path,
    kind: "openapi",
    autoSave,
    entityId: workspace.id,
    ownerId: workspace.id,
    removeFromMemory,
    source: () => workspace.openApi?.document,
    serialize: () => {
      const contract = workspace.openApi;
      if (!contract) throw new Error("This workspace has no OpenAPI contract.");
      const format = /\.ya?ml$/i.test(path) ? "yaml" : "json";
      const content = serializeOpenApiDocument(contract.document, format);
      parseOpenApiDocument(content);
      return content;
    },
  });
}

export function useOpenApiFiles({
  workspaces,
  tabs,
  activeWorkspaceId,
  removeWorkspaceFromMemory,
}: OpenApiFileOptions) {
  const { t } = useI18n();

  async function importOpenApiFile() {
    try {
      const selectedPath = await open({
        title: t("openapi.import"),
        multiple: false,
        filters: [
          {
            name: "OpenAPI",
            extensions: ["json", "yaml", "yml"],
          },
        ],
      });
      if (!selectedPath || Array.isArray(selectedPath)) return;
      if (rejectIfFileAlreadyOpen(selectedPath)) return;

      const sourceName = fileName(selectedPath);
      const content = await performFileOperation(selectedPath, "reading", () =>
        readTextFile(selectedPath),
      );
      const parsedDocument = parseOpenApiDocument(content);
      const includeCredentials =
        !findCredentialValues(parsedDocument).length ||
        (await ask(t("openapi.importCredentialsPrompt")));
      const document = includeCredentials
        ? parsedDocument
        : redactCredentialValues(sanitizeOpenApiDocument(parsedDocument));
      const incoming = openApiDocumentToWorkspace(document, sourceName);
      if (!includeCredentials) {
        incoming.requests = incoming.requests.map((request) => ({
          ...request,
          reqBody: redactCredentialValues(request.reqBody),
        }));
      }

      const incomingContract = incoming.openApi;
      if (!incomingContract) {
        throw new Error(
          "The imported OpenAPI workspace is missing contract metadata.",
        );
      }
      const matchesContract = (workspace: Workspace) => {
        const contract = workspace.openApi;
        return Boolean(
          contract &&
          (normalizeTitle(contract.title) ===
            normalizeTitle(incomingContract.title) ||
            normalizeTitle(contract.sourceName) ===
              normalizeTitle(incomingContract.sourceName)),
        );
      };
      const activeWorkspace = workspaces.value.find(
        (workspace) => workspace.id === activeWorkspaceId.value,
      );
      const matchingWorkspace =
        activeWorkspace && matchesContract(activeWorkspace)
          ? activeWorkspace
          : workspaces.value.find(matchesContract);
      if (matchingWorkspace) {
        const shouldUpdate = await ask(
          t("openapi.updatePrompt", { title: matchingWorkspace.name }),
        );
        if (shouldUpdate) {
          const updatedRequests = updateWorkspaceFromOpenApi(
            matchingWorkspace,
            incoming,
          );
          for (const request of updatedRequests) {
            for (const tab of tabs.value) {
              if (
                tab.workspaceId === matchingWorkspace.id &&
                tab.savedRequestId === request.id
              ) {
                syncSavedRequestToTab(request, tab);
              }
            }
          }
          activeWorkspaceId.value = matchingWorkspace.id;
          registerOpenApiFileSession(
            matchingWorkspace,
            selectedPath,
            await askFileAutoSave(selectedPath),
            () => removeWorkspaceFromMemory?.(matchingWorkspace.id) ?? false,
          );
          return;
        }
      }

      incoming.name = uniqueWorkspaceName(incoming.name, workspaces.value);
      workspaces.value = [...workspaces.value, incoming];
      activeWorkspaceId.value = incoming.id;
      registerOpenApiFileSession(
        incoming,
        selectedPath,
        await askFileAutoSave(selectedPath),
        () => removeWorkspaceFromMemory?.(incoming.id) ?? false,
      );
    } catch (error) {
      console.error("Unable to import OpenAPI contract.", error);
      showAppAlert(t("openapi.importError", { error: getErrorMessage(error) }));
    }
  }

  async function exportOpenApiDocumentation() {
    const workspace = workspaces.value.find(
      (item) => item.id === activeWorkspaceId.value,
    );
    if (!workspace) {
      showAppAlert(t("openapi.noWorkspace"));
      return;
    }

    try {
      const document = workspaceToOpenApiDocument(workspace);
      const includeCredentials =
        !findCredentialValues(document).length ||
        (await ask(t("openapi.exportCredentialsPrompt")));
      const exportDocument = includeCredentials
        ? document
        : redactCredentialValues(sanitizeOpenApiDocument(document));
      const suggestedName = `${
        workspace.name.trim().replace(/[^\p{L}\p{N}._-]+/gu, "_") || "api"
      }_openapi.json`;
      const path = await save({
        title: t("openapi.export"),
        defaultPath: suggestedName,
        filters: [
          { name: "OpenAPI JSON", extensions: ["json"] },
          { name: "OpenAPI YAML", extensions: ["yaml", "yml"] },
        ],
      });
      if (!path) return;
      const format = /\.ya?ml$/i.test(path) ? "yaml" : "json";
      await performFileOperation(path, "writing", () =>
        writeTextFile(path, serializeOpenApiDocument(exportDocument, format)),
      );
    } catch (error) {
      console.error("Unable to export OpenAPI documentation.", error);
      showAppAlert(t("openapi.exportError", { error: getErrorMessage(error) }));
    }
  }

  return { importOpenApiFile, exportOpenApiDocumentation };
}
