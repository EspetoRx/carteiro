import type { ComputedRef, Ref } from "vue";
import type { Environment, Workspace } from "../types/sidebar";
import {
  askFileAutoSave,
  performFileOperation,
  rejectIfFileAlreadyOpen,
} from "./useFileSessions";
import { registerWorkspaceFileSession } from "./useWorkspaceFileSession";

interface WorkspaceFileHandlerOptions {
  workspaces: Ref<Workspace[]>;
  activeWorkspaceId: Ref<string>;
  environments: ComputedRef<Environment[]>;
  activeEnvId: ComputedRef<string>;
  importWorkspace: (workspace: Workspace) => void;
}

export function useWorkspaceFileHandler({
  workspaces,
  activeWorkspaceId,
  environments,
  activeEnvId,
  importWorkspace,
}: WorkspaceFileHandlerOptions) {
  async function importWorkspaceFromFile() {
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const { readTextFile } = await import("@tauri-apps/plugin-fs");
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

      if (
        !parsed.name ||
        !Array.isArray(parsed.folders) ||
        !Array.isArray(parsed.requests)
      ) {
        alert("O arquivo selecionado não é um arquivo .cwsk válido.");
        return;
      }

      const workspace = {
        ...parsed,
        id: `ws-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        environments: Array.isArray(parsed.environments)
          ? parsed.environments
          : [],
        activeEnvId: parsed.activeEnvId ?? null,
      } as Workspace;

      importWorkspace(workspace);
      activeWorkspaceId.value = workspace.id;
      const importedWorkspace = workspaces.value.find(
        (item) => item.id === workspace.id,
      );
      if (importedWorkspace) {
        registerWorkspaceFileSession(
          importedWorkspace,
          selectedPath,
          await askFileAutoSave(selectedPath),
        );
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        alert(
          `Erro ao ler o arquivo .cwsk do workspace: ${err?.message || String(err)}`,
        );
        console.error(err);
      }
    }
  }

  async function exportActiveWorkspace() {
    const workspace = workspaces.value.find(
      (item) => item.id === activeWorkspaceId.value,
    );
    if (!workspace) {
      alert("Nenhum workspace ativo encontrado para exportar.");
      return;
    }

    const exportData: Workspace = JSON.parse(JSON.stringify(workspace));
    exportData.environments = JSON.parse(
      JSON.stringify(environments.value || []),
    );
    exportData.activeEnvId = activeEnvId.value || null;
    const fileContent = JSON.stringify(exportData, null, 2);
    const safeName = workspace.name.toLowerCase().replace(/[^a-z0-9]/g, "_");

    try {
      const { save } = await import("@tauri-apps/plugin-dialog");
      const { writeTextFile } = await import("@tauri-apps/plugin-fs");
      const filePath = await save({
        defaultPath: `${safeName}.cwsk`,
        filters: [{ name: "Carteiro Workspace", extensions: ["cwsk"] }],
      });

      if (filePath) {
        await performFileOperation(filePath, "writing", () =>
          writeTextFile(filePath, fileContent),
        );
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        console.error("Erro ao exportar workspace:", err);
        alert(
          `Não foi possível salvar o arquivo: ${err?.message || String(err)}`,
        );
      }
    }
  }

  function handleWorkspaceImport(
    workspace: Workspace,
    sourceFile?: { path: string; autoSave: boolean },
  ) {
    importWorkspace(workspace);
    if (!sourceFile) return;

    const importedWorkspace = workspaces.value.find(
      (item) => item.id === workspace.id,
    );
    if (importedWorkspace) {
      registerWorkspaceFileSession(
        importedWorkspace,
        sourceFile.path,
        sourceFile.autoSave,
      );
    }
  }

  return {
    importWorkspaceFromFile,
    exportActiveWorkspace,
    handleWorkspaceImport,
  };
}
