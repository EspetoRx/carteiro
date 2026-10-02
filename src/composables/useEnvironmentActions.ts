import { ref } from "vue";
import { useEnvironments } from "./useEnvironments";
import { useFileOperations } from "./useFileOperations";

export type EnvironmentModalKind =
  | "create"
  | "add-variable"
  | "export"
  | "delete";

// Estado compartilhado entre o header, o menu nativo e o modal.
const modalKind = ref<EnvironmentModalKind | null>(null);
// Quando definido, o modal opera nesse environment sem permitir escolher outro.
const lockedEnvId = ref<string | null>(null);

export function useEnvironmentActions() {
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
    const next =
      index < 0
        ? step === 1
          ? 0
          : list.length - 1
        : (index + step + list.length) % list.length;
    activeEnvId.value = list[next].id;
  }

  async function importEnvironmentFromFile() {
    try {
      const { open } = await import("@tauri-apps/plugin-dialog");
      const { readTextFile } = await import("@tauri-apps/plugin-fs");

      const selectedPath = await open({
        multiple: false,
        filters: [{ name: "Environment", extensions: ["json"] }],
      });
      if (!selectedPath) return;

      const data = JSON.parse(await readTextFile(selectedPath as string));
      if (!data || typeof data !== "object") {
        alert("Arquivo de environment inválido.");
        return;
      }

      const baseName = data.name || "Imported Environment";
      const names = new Set(
        environments.value.map((e) => e.name.toLowerCase()),
      );
      let name = baseName;
      let suffix = 2;
      while (names.has(name.toLowerCase())) {
        name = `${baseName} (${suffix++})`;
      }
      importEnvironment(data, name);
    } catch (err: any) {
      alert(`Falha ao importar environment: ${err?.message || String(err)}`);
    }
  }

  return {
    environments,
    activeEnvId,
    modalKind,
    lockedEnvId,
    openModal,
    closeModal,
    openDeleteActive,
    openDeleteById,
    exportActiveEnvironment,
    exportEnvironmentById,
    cycleEnvironment,
    importEnvironmentFromFile,
  };
}
