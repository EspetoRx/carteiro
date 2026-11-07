import type { ComputedRef, Ref } from "vue";
import { useExternalImportReport } from "../files/useExternalImportReport";
import { useI18n } from "../../i18n";
import { showAppAlert } from "../app/useAppAlerts";
import type { Environment } from "../../types/environments/environment";
import type { Workspace } from "../../types/workspaces/workspace";
import type { Tab } from "../../types/app/tab";
import {
  askFileAutoSave,
  performFileOperation,
  rejectIfFileAlreadyOpen,
  unregisterFileSessionsByOwner,
} from "../files/useFileSessions";
import { registerWorkspaceFileSession } from "./useWorkspaceFileSession";
import { useEnvironments } from "../environments/useEnvironments";
import { loadWorkspaceProject } from "../../utils/workspaces/workspaceProject";
import { open, save, readTextFile, writeTextFile, isBrowserPath, ask } from "../../utils/files/fileSystem";
import { parseExternalFiles } from "../../utils/files/external-import";
import { bundleToWorkspace, workspaceBundles } from "../../utils/files/external-import/convert";
import { pickExternalFiles } from "../../utils/files/external-import/pick";
import {
  findCredentialValues,
  redactCredentialValues,
} from "../../utils/security/credentialProtection";

interface WorkspaceFileHandlerOptions {
  workspaces: Ref<Workspace[]>;
  tabs: Ref<Tab[]>;
  closeTab: (tabId: string) => void;
  activeWorkspaceId: Ref<string>;
  environments: ComputedRef<Environment[]>;
  activeEnvId: ComputedRef<string>;
  importWorkspace: (workspace: Workspace) => void;
  requestImportRenames: (details: {
    workspaceName: string;
    workspaceNameConflict: boolean;
    existingWorkspaceNames: string[];
    environmentNames: string[];
    conflictingEnvironments: { index: number; name: string }[];
    existingEnvironmentNames: string[];
  }) => Promise<{
    workspaceName: string;
    environmentNames: Record<number, string>;
  } | null>;
}

function getErrorMessage(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    error.message
  ) {
    return String(error.message);
  }
  return String(error);
}

function isAbortError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AbortError"
  );
}

export function useWorkspaceFileHandler({
  workspaces,
  tabs,
  closeTab,
  activeWorkspaceId,
  environments,
  activeEnvId,
  importWorkspace,
  requestImportRenames,
}: WorkspaceFileHandlerOptions) {
  const { t } = useI18n();
  const { reportImportWarnings } = useExternalImportReport();
  const { environments: globalEnvironments } = useEnvironments();

  async function prepareWorkspaceImport(source: Workspace) {
    const workspace: Workspace = {
      ...source,
      id: `ws-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      name: source.name.trim(),
      projectPath: undefined,
      projectPathSelected: false,
      projectInitialized: false,
      environments: (source.environments ?? []).map((environment) => ({
        ...environment,
        variables: (environment.variables ?? []).map((variable) => ({
          ...variable,
        })),
      })),
    };
    const existingWorkspaceNames = workspaces.value.map((item) => item.name);
    const workspaceNameConflict = existingWorkspaceNames.some(
      (name) =>
        name.trim().toLowerCase() === workspace.name.trim().toLowerCase(),
    );
    const existingEnvironmentNames = globalEnvironments.value.map(
      (environment) => environment.name,
    );
    const seenEnvironmentNames = new Set(
      existingEnvironmentNames.map((name) => name.trim().toLowerCase()),
    );
    const conflictingEnvironments: { index: number; name: string }[] = [];
    workspace.environments.forEach((environment, index) => {
      const normalizedName = environment.name.trim().toLowerCase();
      if (!normalizedName || seenEnvironmentNames.has(normalizedName)) {
        conflictingEnvironments.push({ index, name: environment.name });
      }
      seenEnvironmentNames.add(normalizedName);
    });

    if (workspaceNameConflict || conflictingEnvironments.length > 0) {
      const renames = await requestImportRenames({
        workspaceName: workspace.name,
        workspaceNameConflict,
        existingWorkspaceNames,
        environmentNames: workspace.environments.map((item) => item.name),
        conflictingEnvironments,
        existingEnvironmentNames,
      });
      if (!renames) return null;
      workspace.name = renames.workspaceName.trim();
      workspace.environments.forEach((environment, index) => {
        const renamed = renames.environmentNames[index];
        if (renamed) environment.name = renamed.trim();
      });
    }

    const originalActiveEnvironmentId = workspace.activeEnvId;
    const activeEnvironmentIndex = workspace.environments.findIndex(
      (environment) => environment.id === originalActiveEnvironmentId,
    );
    workspace.environments = workspace.environments.map((environment) => ({
      ...environment,
      id: `env-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
    }));
    workspace.activeEnvId =
      activeEnvironmentIndex >= 0
        ? workspace.environments[activeEnvironmentIndex]?.id ?? null
        : null;
    return workspace;
  }

  async function importWorkspaceFromFile() {
    try {
      const selectedPath = await open({
        multiple: false,
        filters: [{ name: "Carteiro Workspace", extensions: ["cwsk"] }],
      });

      if (!selectedPath || Array.isArray(selectedPath)) return;
      if (rejectIfFileAlreadyOpen(selectedPath)) return;

      const content = await performFileOperation(selectedPath, "reading", () =>
        readTextFile(selectedPath),
      );
      const parsed = JSON.parse(content);
      const isProjectManifest = parsed.projectVersion === 1;
      let rootPath = selectedPath.replace(/[/\\][^/\\]+$/, "");
      if (isProjectManifest && isBrowserPath(selectedPath)) {
        if (!await ask("Este workspace referencia arquivos de uma pasta. Selecione a pasta que contém workspace.cwsk para importar todos os arquivos.")) return;
        const directory = await open({ directory: true, multiple: false, directoryAccess: "read" });
        if (!directory || Array.isArray(directory)) return;
        rootPath = directory;
      }
      const workspaceData = isProjectManifest
        ? await loadWorkspaceProject(rootPath)
        : parsed;

      if (
        !workspaceData.name ||
        !String(workspaceData.name).trim() ||
        !Array.isArray(workspaceData.folders) ||
        !Array.isArray(workspaceData.requests)
      ) {
        showAppAlert(t("workspace.alert.invalidFile"));
        return;
      }

      const workspace = {
        ...workspaceData,
        environments: Array.isArray(workspaceData.environments)
          ? workspaceData.environments
          : [],
        activeEnvId: workspaceData.activeEnvId ?? null,
      } as Workspace;
      const preparedWorkspace = await prepareWorkspaceImport(workspace);
      if (!preparedWorkspace) return;

      importWorkspace(preparedWorkspace);
      activeWorkspaceId.value = preparedWorkspace.id;
      const importedWorkspace = workspaces.value.find(
        (item) => item.id === preparedWorkspace.id,
      );
      if (importedWorkspace && !isProjectManifest) {
        registerWorkspaceFileSession(
          importedWorkspace,
          selectedPath,
          await askFileAutoSave(selectedPath),
          () => removeWorkspaceFromMemory(importedWorkspace.id),
        );
      }
    } catch (err) {
      if (!isAbortError(err)) {
        showAppAlert(
          t("workspace.alert.readFile", {
            error: getErrorMessage(err),
          }),
        );
        console.error(err);
      }
    }
  }

  async function exportWorkspaceById(workspaceId: string) {
    const workspace = workspaces.value.find(
      (item) => item.id === workspaceId,
    );
    if (!workspace) {
      console.error(`Workspace ${workspaceId} was not found for export.`);
      return;
    }

    const exportData: Workspace = JSON.parse(JSON.stringify(workspace));
    delete exportData.projectPath;
    delete exportData.projectPathSelected;
    delete exportData.projectInitialized;
    exportData.environments = JSON.parse(JSON.stringify(workspace.environments || []));
    exportData.activeEnvId = workspace.activeEnvId || null;
    const hasCredentials = findCredentialValues(exportData).length > 0;
    const includeCredentials =
      !hasCredentials || (await ask(t("security.exportCredentialsPrompt")));
    const fileContent = JSON.stringify(
      includeCredentials
        ? exportData
        : redactCredentialValues(exportData),
      null,
      2,
    );
    const safeName = workspace.name.toLowerCase().replace(/[^a-z0-9]/g, "_");

    try {
      const filePath = await save({
        defaultPath: `${safeName}.cwsk`,
        filters: [{ name: "Carteiro Workspace", extensions: ["cwsk"] }],
      });

      if (filePath) {
        await performFileOperation(filePath, "writing", () =>
          writeTextFile(filePath, fileContent),
        );
      }

    } catch (err) {
      if (!isAbortError(err)) {
        console.error("Erro ao exportar workspace:", err);
        showAppAlert(
          t("workspace.alert.saveFile", {
            error: getErrorMessage(err),
          }),
        );
      }
    }
  }

  async function exportActiveWorkspace() {
    if (!activeWorkspaceId.value) return;
    await exportWorkspaceById(activeWorkspaceId.value);
  }

  async function handleWorkspaceImport(
    workspace: Workspace,
    sourceFile?: { path: string; autoSave: boolean },
  ) {
    const importedWorkspace = await prepareWorkspaceImport(workspace);
    if (!importedWorkspace) return null;

    importWorkspace(importedWorkspace);
    activeWorkspaceId.value = importedWorkspace.id;
    if (!sourceFile) return importedWorkspace;

    const registeredWorkspace = workspaces.value.find(
      (item) => item.id === importedWorkspace.id,
    );
    if (registeredWorkspace) {
      registerWorkspaceFileSession(
        registeredWorkspace,
        sourceFile.path,
        sourceFile.autoSave,
        () => removeWorkspaceFromMemory(registeredWorkspace.id),
      );
    }
    return importedWorkspace;
  }

  function removeWorkspaceFromMemory(workspaceId: string) {
    const workspace = workspaces.value.find((item) => item.id === workspaceId);
    if (!workspace) return false;
    if (workspaces.value.length <= 1) {
      workspaces.value.push({
        id: `default-ws-${Date.now()}`,
        name: "Default Workspace",
        folders: [],
        requests: [],
        activeEnvId: null,
        flows: [],
        environments: [],
      });
    }
    tabs.value
      .filter((tab) => tab.workspaceId === workspaceId)
      .forEach((tab) => closeTab(tab.id));
    workspace.flows?.forEach((flow) =>
      unregisterFileSessionsByOwner(flow.id),
    );
    workspaces.value = workspaces.value.filter(
      (workspace) => workspace.id !== workspaceId,
    );
    if (activeWorkspaceId.value === workspaceId) {
      activeWorkspaceId.value = "";
    }
    return true;
  }

  async function importExternalWorkspace() {
    try {
      const files = await pickExternalFiles(true);
      if (!files.length) return;
      const bundles = workspaceBundles(parseExternalFiles(files));
      if (!bundles.length) {
        throw new Error("Nenhuma coleção ou workspace compatível foi encontrado nos arquivos selecionados.");
      }
      for (const bundle of bundles) {
        // A cópia importada não é associada ao arquivo de origem para nunca sobrescrever o export do outro app.
        await handleWorkspaceImport(bundleToWorkspace(bundle));
      }
      reportImportWarnings(bundles, "workspace");
    } catch (err) {
      if (isAbortError(err)) return;
      console.error("Unable to import external workspace.", err);
      showAppAlert(
        t("workspace.alert.import", { error: getErrorMessage(err) }),
      );
    }
  }

  return {
    importWorkspaceFromFile,
    importExternalWorkspace,
    exportActiveWorkspace,
    exportWorkspaceById,
    handleWorkspaceImport,
    removeWorkspaceFromMemory,
  };
}
