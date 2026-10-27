import { ref, watch, type Ref } from "vue";
import type { Environment } from "../../types/environments/environment";
import type { Workspace } from "../../types/workspaces/workspace";
import type { DuplicateNameEntry } from "../../types/common/duplicateName";

interface ImportRenameDetails {
  workspaceName: string;
  workspaceNameConflict: boolean;
  existingWorkspaceNames: string[];
  environmentNames: string[];
  conflictingEnvironments: { index: number; name: string }[];
  existingEnvironmentNames: string[];
}

interface ImportRenames {
  workspaceName: string;
  environmentNames: Record<number, string>;
}

export function useDuplicateNameHandling(
  workspaces: Ref<Workspace[]>,
  environments: Ref<Environment[]>,
) {
  const pendingImportRenames = ref<
    (ImportRenameDetails & {
      resolve: (value: ImportRenames | null) => void;
    }) | null
  >(null);

  function requestImportRenames(
    details: ImportRenameDetails,
  ): Promise<ImportRenames | null> {
    return new Promise((resolve) => {
      pendingImportRenames.value?.resolve(null);
      pendingImportRenames.value = { ...details, resolve };
    });
  }

  function finishImportRenames(value: ImportRenames | null) {
    const pending = pendingImportRenames.value;
    if (!pending) return;
    pendingImportRenames.value = null;
    pending.resolve(value);
  }

  const pendingDuplicateNames = ref<{
    duplicates: DuplicateNameEntry[];
    allEntries: DuplicateNameEntry[];
  } | null>(null);

  function collectNamedEntities(): DuplicateNameEntry[] {
    const entries: DuplicateNameEntry[] = workspaces.value.map((workspace) => ({
      key: `workspace:${workspace.id}`,
      id: workspace.id,
      kind: "workspace",
      name: workspace.name,
    }));
    const environmentById = new Map<string, DuplicateNameEntry>();

    for (const environment of environments.value) {
      environmentById.set(environment.id, {
        key: `environment:${environment.id}`,
        id: environment.id,
        kind: "environment",
        name: environment.name,
      });
    }
    for (const workspace of workspaces.value) {
      for (const environment of workspace.environments ?? []) {
        if (!environmentById.has(environment.id)) {
          environmentById.set(environment.id, {
            key: `environment:${environment.id}`,
            id: environment.id,
            kind: "environment",
            name: environment.name,
          });
        }
      }
    }

    return [...entries, ...environmentById.values()];
  }

  function findDuplicateNameEntries(entries: DuplicateNameEntry[]) {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      const key = `${entry.kind}:${entry.name.trim().toLowerCase()}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return entries.filter(
      (entry) =>
        counts.get(`${entry.kind}:${entry.name.trim().toLowerCase()}`)! > 1,
    );
  }

  watch(
    () => {
      const entries = collectNamedEntities();
      return {
        signature: entries.map((entry) => `${entry.key}:${entry.name}`).join("|"),
        importModalOpen: pendingImportRenames.value !== null,
      };
    },
    ({ importModalOpen }) => {
      if (importModalOpen) return;
      const allEntries = collectNamedEntities();
      const duplicates = findDuplicateNameEntries(allEntries);
      pendingDuplicateNames.value = duplicates.length
        ? { duplicates, allEntries }
        : null;
    },
    { immediate: true, flush: "post" },
  );

  function applyDuplicateNameRenames(names: Record<string, string>) {
    const duplicates = pendingDuplicateNames.value?.duplicates ?? [];
    for (const entry of duplicates) {
      const name = names[entry.key]?.trim();
      if (!name) continue;
      if (entry.kind === "workspace") {
        const workspace = workspaces.value.find((item) => item.id === entry.id);
        if (workspace) workspace.name = name;
        continue;
      }

      const globalEnvironment = environments.value.find(
        (item) => item.id === entry.id,
      );
      if (globalEnvironment) globalEnvironment.name = name;
      for (const workspace of workspaces.value) {
        const environment = workspace.environments?.find(
          (item) => item.id === entry.id,
        );
        if (environment) environment.name = name;
      }
    }
    pendingDuplicateNames.value = null;
  }

  return {
    pendingImportRenames,
    pendingDuplicateNames,
    requestImportRenames,
    finishImportRenames,
    applyDuplicateNameRenames,
  };
}
