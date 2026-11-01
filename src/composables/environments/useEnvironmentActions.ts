import { ref } from "vue";
import { useExternalImportReport } from "../files/useExternalImportReport";
import { useI18n } from "../../i18n";
import { showAppAlert } from "../app/useAppAlerts";
import { useEnvironments } from "./useEnvironments";
import { useFileOperations } from "../files/useFileOperations";
import { pickTextFile } from "../../utils/files/filePicker";
import { parseExternalFiles } from "../../utils/files/external-import";
import { bundleToEnvironmentData } from "../../utils/files/external-import/convert";
import { pickExternalFiles } from "../../utils/files/external-import/pick";
import type { Environment } from "../../types/environments/environment";
import {
  askFileAutoSave,
  registerFileSession,
  rejectIfFileAlreadyOpen,
} from "../files/useFileSessions";

export type EnvironmentModalKind =
  | "create"
  | "add-variable"
  | "export"
  | "delete"
  | "import-rename";

// Estado compartilhado entre o header, o menu nativo e o modal.
const modalKind = ref<EnvironmentModalKind | null>(null);
// Quando definido, o modal opera nesse environment sem permitir escolher outro.
const lockedEnvId = ref<string | null>(null);
// Environment lido do arquivo que aguarda um nome único.
const pendingImport = ref<Environment | null>(null);
const pendingImportFile = ref<{ path: string; autoSave: boolean } | null>(null);

export function registerEnvironmentFileSession(
  environment: Environment,
  path: string,
  autoSave: boolean,
) {
  const { environments, deleteEnvironment } = useEnvironments();
  registerFileSession({
    id: `environment:${environment.id}`,
    path,
    kind: "environment",
    autoSave,
    entityId: environment.id,
    removeFromMemory: () => deleteEnvironment(environment.id),
    source: () => environments.value.find((item) => item.id === environment.id),
    serialize: () =>
      JSON.stringify(
        {
          name: environment.name,
          variables: environment.variables.map(
            ({ key, value, enabled, show }) => ({
              key,
              value: show === false ? "" : value,
              enabled,
              show: show ?? true,
            }),
          ),
        },
        null,
        2,
      ),
  });
}

export function useEnvironmentActions() {
  const { t } = useI18n();
  const { reportImportWarnings } = useExternalImportReport();
  const { environments, activeEnvId, activeEnvironment, importEnvironment } =
    useEnvironments();
  const { exportEnvironmentToFile } = useFileOperations();

  function openModal(
    kind: EnvironmentModalKind,
    lockedId: string | null = null,
  ) {
    lockedEnvId.value = lockedId;
    modalKind.value = kind;
  }

  function closeModal() {
    modalKind.value = null;
    pendingImport.value = null;
    pendingImportFile.value = null;
  }

  function openDeleteActive() {
    if (activeEnvironment.value)
      openModal("delete", activeEnvironment.value.id);
  }

  function openDeleteById(id: string) {
    if (environments.value.some((e) => e.id === id)) openModal("delete", id);
  }

  async function exportActiveEnvironment() {
    if (activeEnvironment.value) {
      await exportEnvironmentToFile(activeEnvironment.value);
    }
  }

  async function exportEnvironmentById(id: string) {
    const env = environments.value.find((e) => e.id === id);
    if (env) await exportEnvironmentToFile(env);
  }

  function cycleEnvironment(step: 1 | -1) {
    const list = environments.value;
    if (list.length === 0) return;
    const index = list.findIndex((e) => e.id === activeEnvId.value);
    const next = index + step;
    if (next < 0 || next >= list.length) return;
    activeEnvId.value = list[next].id;
  }

  async function importEnvironmentFromFile() {
    try {
      const picked = await pickTextFile("cenv");
      if (!picked) return;
      if (rejectIfFileAlreadyOpen(picked.path)) return;

      const data = JSON.parse(picked.text);
      if (!data || typeof data !== "object" || typeof data.name !== "string" ||
          !data.name.trim() || !Array.isArray(data.variables)) {
        throw new Error("Arquivo de environment inválido.");
      }
      const autoSave = await askFileAutoSave(picked.path);

      const baseName = data.name || "Imported Environment";
      const nameExists = environments.value.some(
        (e) => e.name.trim().toLowerCase() === baseName.trim().toLowerCase(),
      );
      if (nameExists) {
        pendingImport.value = data;
        pendingImportFile.value = { path: picked.path, autoSave };
        openModal("import-rename");
        return;
      }
      const environment = await importEnvironment(data, baseName);
      if (!environment) {
        throw new Error("Já existe um environment com esse nome.");
      }
      registerEnvironmentFileSession(environment, picked.path, autoSave);
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      console.error("Unable to import environment.", err);
      showAppAlert(
        t("environment.alert.import", { error: err?.message || String(err) }),
      );
    }
  }

  async function importExternalEnvironments() {
    try {
      const files = await pickExternalFiles(true);
      if (!files.length) return;
      const bundles = parseExternalFiles(files);
      const imported = bundles.flatMap(bundleToEnvironmentData);
      if (!imported.length) {
        throw new Error("Nenhum ambiente de variáveis compatível foi encontrado nos arquivos selecionados.");
      }
      for (const data of imported) {
        const usedNames = new Set(
          environments.value.map((item) => item.name.trim().toLowerCase()),
        );
        let name = data.name.trim() || "Imported Environment";
        for (let suffix = 2; usedNames.has(name.toLowerCase()); suffix += 1) {
          name = `${data.name.trim() || "Imported Environment"} (${suffix})`;
        }
        await importEnvironment(data, name);
      }
      reportImportWarnings(bundles, "environment");
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      console.error("Unable to import external environment.", err);
      showAppAlert(
        t("environment.alert.import", { error: err?.message || String(err) }),
      );
    }
  }

  return {
    environments,
    activeEnvId,
    modalKind,
    lockedEnvId,
    pendingImport,
    pendingImportFile,
    openModal,
    closeModal,
    openDeleteActive,
    openDeleteById,
    exportActiveEnvironment,
    exportEnvironmentById,
    cycleEnvironment,
    importEnvironmentFromFile,
    importExternalEnvironments,
  };
}
