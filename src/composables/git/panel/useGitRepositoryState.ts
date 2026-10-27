import { computed, ref } from "vue";
import type { ChangedFile, GitBranch, GitPanelProps, GitWorkspaceStatus } from "../../../types/git/panel";


export function useGitRepositoryState(props: GitPanelProps) {

  const repositoryStatus = ref<GitWorkspaceStatus | null>(null);

  const commandOutput = ref("");

  const commandInput = ref("");

  const expandedSections = ref(
    new Set(["repository", "changes", "working-tree", "history", "command"]),
  );

  const isLoading = ref(false);

  const isRunningCommand = ref(false);

  const currentRoot = computed(() =>
    props.workspace?.projectPathSelected ? props.workspace.projectPath || "" : "",
  );

  const canInitialize = computed(() =>
    repositoryStatus.value !== null && !repositoryStatus.value.isRepository,
  );

  const changedFiles = computed<ChangedFile[]>(() =>
    (repositoryStatus.value?.status || "")
      .split("\n")
      .filter((line) => line.trim() && !line.startsWith("##"))
      .map((line) => ({ code: line.slice(0, 2), path: line.slice(3) })),
  );

  const stagedFiles = computed(() =>
    changedFiles.value.filter((file) => file.code[0] !== " " && file.code !== "??"),
  );

  const unstagedFiles = computed(() =>
    changedFiles.value.filter((file) => file.code[1] !== " " || file.code === "??"),
  );

  const commits = computed(() =>
    (repositoryStatus.value?.log || "")
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [hash = "", subject = "", author = ""] = line.split("\t");
        return { hash, subject, author };
      }),
  );

  const branches = computed<GitBranch[]>(() =>
    (repositoryStatus.value?.branches || "")
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [ref = "", head = "", upstream = "", tracking = "", hash = "", subject = ""] =
          line.split("\t");
        const remote = ref.startsWith("refs/remotes/");
        return {
          name: ref.replace(/^refs\/(heads|remotes)\//, ""),
          current: head === "*",
          upstream,
          tracking,
          hash,
          subject,
          remote,
        };
      })
      .filter((branch, _, allBranches) => {
        if (branch.remote && branch.name.endsWith("/HEAD")) return false;
        if (!branch.remote) return true;
        const localName = branch.name.slice(branch.name.indexOf("/") + 1);
        return !allBranches.some(
          (candidate) => !candidate.remote && candidate.name === localName,
        );
      }),
  );

  const currentLocalBranch = computed(() =>
    branches.value.find((branch) => !branch.remote && branch.current),
  );

  const canPublishCurrentBranch = computed(
    () =>
      Boolean(
        repositoryStatus.value?.hasRemote &&
        currentLocalBranch.value &&
        !currentLocalBranch.value.upstream,
      ),
  );

  const canIntegrateBranch = computed(() =>
    branches.value.some((branch) => branch.name !== repositoryStatus.value?.branch),
  );

  const canCheckoutBranch = computed(() =>
    branches.value.some(
      (branch) => !branch.current || branch.remote,
    ),
  );

  return {
    repositoryStatus,
    commandOutput,
    commandInput,
    expandedSections,
    isLoading,
    isRunningCommand,
    currentRoot,
    canInitialize,
    changedFiles,
    stagedFiles,
    unstagedFiles,
    commits,
    branches,
    currentLocalBranch,
    canPublishCurrentBranch,
    canIntegrateBranch,
    canCheckoutBranch,
  };
}
