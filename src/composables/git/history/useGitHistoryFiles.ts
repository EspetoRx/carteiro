import { computed, type Ref } from "vue";
import type { ChangedFile, DirectoryChanges } from "../../../types/git/history";

export function useGitHistoryFiles(changedFiles: Ref<ChangedFile[]>, fileSearch: Ref<string>) {
  const filteredFiles = computed(() => {
    const query = fileSearch.value.trim().toLocaleLowerCase();
    return changedFiles.value.filter((file) => !query || file.path.toLocaleLowerCase().includes(query));
  });

  const commitTotals = computed(() => changedFiles.value.reduce(
    (totals, file) => ({
      additions: totals.additions + file.additions,
      deletions: totals.deletions + file.deletions,
    }),
    { additions: 0, deletions: 0 },
  ));

  const directories = computed<DirectoryChanges[]>(() => {
    const grouped = new Map<string, DirectoryChanges>();
    for (const file of filteredFiles.value) {
      const separator = file.path.lastIndexOf("/");
      const directory = separator < 0 ? "." : file.path.slice(0, separator);
      const group = grouped.get(directory) || {
        path: directory,
        files: [],
        additions: 0,
        deletions: 0,
      };
      group.files.push(file);
      group.additions += file.additions;
      group.deletions += file.deletions;
      grouped.set(directory, group);
    }
    return [...grouped.values()].sort((left, right) => left.path.localeCompare(right.path));
  });

  return { filteredFiles, commitTotals, directories };
}
