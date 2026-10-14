<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type { Workspace } from "../../types/sidebar";
import { useI18n } from "../../i18n";
import {
  PhArrowClockwise,
  PhArrowUUpLeft,
  PhFolderOpen,
  PhFileText,
  PhGitBranch,
  PhGitCommit,
  PhClock,
  PhCaretDown,
  PhCaretRight,
  PhDotsThree,
} from "@phosphor-icons/vue";
import {
  loadWorkspaceProject,
  syncWorkspaceProject,
} from "../../utils/workspaceProject";

interface GitWorkspaceStatus {
  isRepository: boolean;
  status: string;
  log: string;
  graph: string;
  branch: string;
  branches: string;
  upstream: string;
  tracking: string;
  hasRemote: boolean;
  files: string[];
}

interface GitBranch {
  name: string;
  current: boolean;
  upstream: string;
  tracking: string;
  hash: string;
  subject: string;
  remote: boolean;
}

interface ChangedFile {
  code: string;
  path: string;
}

type CommitAction = "stage-all" | "commit" | "amend" | "commit-push" | "sync";

interface GitFileDiff {
  original: string;
  modified: string;
}

interface GitActionField {
  key: string;
  label: string;
  value: string;
  optional?: boolean;
  options?: Array<{ label: string; value: string }>;
}

interface GitActionDialog {
  title: string;
  submitLabel: string;
  description?: string;
  fields: GitActionField[];
  onSubmit: (values: Record<string, string>) => Promise<boolean | void>;
}

type GitLogLevel = "trace" | "debug" | "info" | "warn" | "error" | "off";

const props = defineProps<{
  workspace?: Workspace;
  gitLogLevel: GitLogLevel;
}>();
const emit = defineEmits<{
  (event: "update-project-path", payload: { workspaceId: string; path: string }): void;
  (event: "reload-workspace", workspace: Workspace): void;
  (event: "open-git-diff", payload: GitFileDiff & { path: string; workspaceId: string }): void;
  (event: "open-git-history", payload: { workspaceId: string; rootPath: string }): void;
  (event: "repository-status", payload: {
    workspaceId: string;
    isRepository: boolean;
    branch: string;
  } | null): void;
  (event: "git-output", entry: {
    id: string;
    timestamp: number;
    level: Exclude<GitLogLevel, "off">;
    command: string;
    message: string;
  }): void;
  (event: "git-status", status: { message: string; state: "success" | "error" }): void;
}>();
const { t } = useI18n();
const repositoryStatus = ref<GitWorkspaceStatus | null>(null);
const commandOutput = ref("");
const commandInput = ref("");
const commitMessage = ref("");
const selectedFiles = ref(new Set<string>());
const selectedCommitAction = ref<CommitAction | null>(null);
const isCommitActionMenuOpen = ref(false);
const expandedSections = ref(
  new Set(["repository", "changes", "working-tree", "history", "command"]),
);
const isActionsMenuOpen = ref(false);
const gitActionDialog = ref<GitActionDialog | null>(null);
const gitActionDialogError = ref("");
const gitActionDialogSubmitting = ref(false);
const isLoading = ref(false);
const isRunningCommand = ref(false);
const commitMessageInput = ref<HTMLTextAreaElement | null>(null);
const isCommitMessageHighlighted = ref(false);
const currentRoot = computed(() =>
  props.workspace?.projectPathSelected ? props.workspace.projectPath || "" : "",
);
let statusRequestId = 0;
let autoFetchTimer: number | undefined;
let commitMessageHighlightTimer: number | undefined;
const gitLogLevelOrder: GitLogLevel[] = ["trace", "debug", "info", "warn", "error", "off"];

function logGit(
  level: Exclude<GitLogLevel, "off">,
  command: string,
  message: string,
) {
  if (
    props.gitLogLevel === "off" ||
    gitLogLevelOrder.indexOf(level) < gitLogLevelOrder.indexOf(props.gitLogLevel)
  ) {
    return;
  }
  emit("git-output", {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    timestamp: Date.now(),
    level,
    command,
    message,
  });
}

function reportGitStatus(message: string, state: "success" | "error") {
  emit("git-status", { message, state });
}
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
const activeCommitAction = computed<CommitAction>(
  () =>
    selectedCommitAction.value ??
    (!stagedFiles.value.length && unstagedFiles.value.length
      ? "stage-all"
      : changedFiles.value.length
      ? repositoryStatus.value?.hasRemote
        ? "commit-push"
        : "commit"
      : repositoryStatus.value?.hasRemote
        ? "sync"
        : "commit"),
);
const commitActionLabelKey = computed(() => {
  switch (activeCommitAction.value) {
    case "stage-all":
      return "git.menu.stageAllChanges";
    case "commit":
      return "git.commit";
    case "amend":
      return "git.menu.amend";
    case "commit-push":
      return "git.menu.commitAndPush";
    case "sync":
      return "git.menu.synchronize";
  }
});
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
async function refresh(autoFetch = false) {
    const requestId = ++statusRequestId;
    const workspaceId = props.workspace?.id;
    const rootPath = currentRoot.value;
  if (!workspaceId || !rootPath) {
    repositoryStatus.value = null;
    emit(
      "repository-status",
      workspaceId
        ? { workspaceId, isRepository: false, branch: "" }
        : null,
    );
    isLoading.value = false;
    return;
  }
  isLoading.value = true;
  let shouldFetch = false;
  try {
    const status = await invoke<GitWorkspaceStatus>(
      "git_workspace_status",
      { rootPath },
    );
    if (
      requestId === statusRequestId &&
      props.workspace?.id === workspaceId &&
      currentRoot.value === rootPath
    ) {
      repositoryStatus.value = status;
      emit("repository-status", {
        workspaceId,
        isRepository: status.isRepository,
        branch: status.branch,
      });
      shouldFetch = autoFetch && status.isRepository && status.hasRemote;
    }
  } catch (error) {
    if (
      requestId === statusRequestId &&
      props.workspace?.id === workspaceId &&
      currentRoot.value === rootPath
    ) {
      repositoryStatus.value = null;
      emit("repository-status", {
        workspaceId,
        isRepository: false,
        branch: "",
      });
      reportGitStatus(String(error), "error");
    }
  } finally {
    if (requestId === statusRequestId) isLoading.value = false;
  }
  if (
    shouldFetch &&
    requestId === statusRequestId &&
    props.workspace?.id === workspaceId &&
    currentRoot.value === rootPath &&
    !isRunningCommand.value
  ) {
    await fetchRemotes();
  }
}

async function chooseWorkspaceFolder() {
  const workspaceId = props.workspace?.id;
  if (!workspaceId) return;
  const selected = await open({ directory: true, multiple: false });
  if (typeof selected !== "string") return;
  emit("update-project-path", {
    workspaceId,
    path: selected,
  });
}

async function reloadFromDisk() {
  if (!currentRoot.value) return;
  try {
    const workspace = await loadWorkspaceProject(currentRoot.value);
    if (workspace.id !== props.workspace?.id) {
      throw new Error(t("git.differentWorkspace"));
    }
    emit("reload-workspace", workspace);
    commandOutput.value = t("git.reloaded");
    reportGitStatus(commandOutput.value, "success");
  } catch (error) {
    commandOutput.value = String(error);
    reportGitStatus(commandOutput.value, "error");
  }
}

async function runGit(
  args: string[],
  options: { synchronize?: boolean; reloadWorkspace?: boolean } = {},
): Promise<boolean> {
  if (!currentRoot.value || isRunningCommand.value) return false;
  const command = `git ${args.join(" ")}`;
  logGit("trace", command, t("git.output.commandStarted"));
  const rootPath = currentRoot.value;
  const workspace = props.workspace;
  const synchronize = options.synchronize !== false;
  const reloadWorkspace = options.reloadWorkspace !== false;
  isRunningCommand.value = true;
  commandOutput.value = "";
  let commandStarted = false;
  let succeeded = false;
  try {
    if (synchronize && workspace) await syncWorkspaceProject(workspace);
    commandStarted = true;
    const output = await invoke<string>("git_workspace_command", {
      rootPath,
      args,
    });
    commandOutput.value = output || t("git.commandSucceeded");
    succeeded = true;
    if (output) {
      const outputLevel = /^\s*warning:/im.test(output) ? "warn" : "debug";
      logGit(outputLevel, command, output);
    }
    logGit("info", command, t("git.commandSucceeded"));
  } catch (error) {
    commandOutput.value = String(error);
    logGit("error", command, commandOutput.value);
  } finally {
    if (commandStarted && reloadWorkspace) {
      try {
        const loadedWorkspace = await loadWorkspaceProject(rootPath);
        emit("reload-workspace", loadedWorkspace);
      } catch (error) {
        commandOutput.value = [
          commandOutput.value,
          `${t("git.reloadFailed")}: ${String(error)}`,
        ]
          .filter(Boolean)
          .join("\n");
        logGit("error", command, commandOutput.value);
        succeeded = false;
      }
    }
    await refresh();
    isRunningCommand.value = false;
    reportGitStatus(
      succeeded ? t("git.commandSucceeded") : commandOutput.value || t("git.commandFailed"),
      succeeded ? "success" : "error",
    );
  }
  return succeeded;
}

async function fetchRemotes() {
  if (!repositoryStatus.value?.hasRemote || isRunningCommand.value) return;
  await runGit(
    ["fetch", "--all", "--prune"],
    { synchronize: false, reloadWorkspace: false },
  );
}

async function openChangeDiff(path: string) {
  if (!currentRoot.value) return;
  try {
    const diff = await invoke<GitFileDiff>("git_workspace_file_diff", {
      rootPath: currentRoot.value,
      relativePath: path,
    });
    if (!props.workspace) return;
    emit("open-git-diff", {
      path,
      ...diff,
      workspaceId: props.workspace.id,
    });
  } catch (error) {
    commandOutput.value = String(error);
    reportGitStatus(commandOutput.value, "error");
  }
}

function toggleSection(name: string) {
  const next = new Set(expandedSections.value);
  if (next.has(name)) next.delete(name);
  else next.add(name);
  expandedSections.value = next;
}

function isSectionExpanded(name: string) {
  return expandedSections.value.has(name);
}

function promptGitValue(label: string, initialValue = "") {
  const value = window.prompt(label, initialValue)?.trim();
  return value || null;
}

function openGitActionDialog(
  title: string,
  submitLabel: string,
  fields: GitActionField[],
  onSubmit: (values: Record<string, string>) => Promise<boolean | void>,
  description?: string,
) {
  if (!fields.length) return;
  gitActionDialogError.value = "";
  isActionsMenuOpen.value = false;
  void nextTick(() => {
    gitActionDialog.value = { title, submitLabel, description, fields, onSubmit };
    void nextTick(() =>
      document
        .querySelector<HTMLInputElement | HTMLSelectElement>(
          ".git-action-dialog input, .git-action-dialog select",
        )
        ?.focus(),
    );
  });
}

function closeGitActionDialog() {
  if (gitActionDialogSubmitting.value) return;
  gitActionDialog.value = null;
  gitActionDialogError.value = "";
}

async function submitGitActionDialog() {
  const dialog = gitActionDialog.value;
  if (!dialog || gitActionDialogSubmitting.value) return;
  const values = Object.fromEntries(
    dialog.fields.map((field) => [field.key, field.value.trim()]),
  );
  const missing = dialog.fields.find(
    (field) => !field.optional && !values[field.key],
  );
  if (missing) {
    gitActionDialogError.value = t("git.menu.fieldRequired", {
      field: missing.label,
    });
    return;
  }
  gitActionDialogSubmitting.value = true;
  gitActionDialogError.value = "";
  commandOutput.value = "";
  try {
    const succeeded = await dialog.onSubmit(values);
    if (succeeded !== false) {
      gitActionDialog.value = null;
    } else if (commandOutput.value) {
      gitActionDialogError.value = commandOutput.value;
    }
  } catch (error) {
    gitActionDialogError.value = String(error);
  } finally {
    gitActionDialogSubmitting.value = false;
  }
}

function branchDialogOptions(includeRemote = true) {
  return branches.value
    .filter((branch) => includeRemote || !branch.remote)
    .map((branch) => ({
      label: `${branch.remote ? `${t("git.menu.remoteBranchPrefix")} ` : ""}${branch.name}${branch.current ? ` (${t("git.currentBranch")})` : ""}`,
      value: branch.name,
    }));
}

async function getRemoteNames() {
  const output = await invoke<string>("git_workspace_command", {
    rootPath: currentRoot.value,
    args: ["remote"],
  });
  return output.split(/\r?\n/).map((remote) => remote.trim()).filter(Boolean);
}

async function getStashOptions() {
  const output = await invoke<string>("git_workspace_command", {
    rootPath: currentRoot.value,
    args: ["stash", "list", "--format=%gd%x09%gs"],
  });
  return output.split(/\r?\n/).filter(Boolean).map((line) => {
    const [ref = "", subject = ""] = line.split("\t");
    return { label: `${ref} — ${subject}`, value: ref };
  });
}

async function getTagOptions() {
  const output = await invoke<string>("git_workspace_command", {
    rootPath: currentRoot.value,
    args: ["tag", "--list"],
  });
  return output.split(/\r?\n/).map((tag) => tag.trim()).filter(Boolean)
    .map((tag) => ({ label: tag, value: tag }));
}

function reportMenuSetupError(error: unknown) {
  commandOutput.value = String(error);
  logGit("error", "git menu", commandOutput.value);
  reportGitStatus(commandOutput.value, "error");
}

async function openBranchDialog(
  operation: "checkout" | "merge" | "rebase",
) {
  const options = branchDialogOptions(operation === "checkout");
  const available = operation === "checkout"
    ? options.filter((option) => !branches.value.find((branch) =>
      branch.name === option.value && branch.current,
    ))
    : options.filter((option) => option.value !== repositoryStatus.value?.branch);
  if (!available.length) {
    reportGitStatus(
      t(operation === "checkout" ? "git.menu.noCheckoutBranches" : "git.menu.noIntegrationBranches"),
      "error",
    );
    return;
  }
  const titleKey = {
    checkout: "git.menu.checkout",
    merge: "git.menu.merge",
    rebase: "git.menu.rebase",
  }[operation];
  const submitKey = {
    checkout: "git.menu.checkout",
    merge: "git.menu.merge",
    rebase: "git.menu.rebase",
  }[operation];
  openGitActionDialog(
    t(titleKey),
    t(submitKey),
    [{
      key: "branch",
      label: t("git.menu.branchNamePrompt"),
      value: available[0]?.value || "",
      options: available,
    }],
    async ({ branch }) => {
      if (operation === "checkout") {
        const target = branches.value.find((item) => item.name === branch);
        return await runGit(
          target?.remote ? ["switch", "--track", branch] : ["switch", branch],
        );
      } else {
        return await runGit([operation, branch]);
      }
    },
  );
}

async function openCreateBranchDialog(fromExisting = false) {
  const options = [
    { label: "HEAD", value: "HEAD" },
    ...branchDialogOptions(),
  ];
  openGitActionDialog(
    t(fromExisting ? "git.menu.createBranchFrom" : "git.createBranch"),
    t("git.createBranch"),
    [
      {
        key: "name",
        label: t("git.menu.newBranchPrompt"),
        value: "",
      },
      ...(fromExisting
        ? [{
            key: "startPoint",
            label: t("git.menu.branchStartPointPrompt"),
            value: repositoryStatus.value?.branch || "HEAD",
            options,
          }]
        : []),
    ],
    async ({ name, startPoint }) => {
      const branchName = name.trim();
      return await runGit([
        "switch",
        "--create",
        branchName,
        ...(fromExisting ? [startPoint || "HEAD"] : []),
      ]);
    },
  );
}

async function openRenameBranchDialog() {
  const localBranches = branchDialogOptions(false);
  if (!localBranches.length) {
    reportGitStatus(t("git.menu.noLocalBranches"), "error");
    return;
  }
  openGitActionDialog(
    t("git.menu.renameBranch"),
    t("git.menu.renameBranch"),
    [
      {
        key: "branch",
        label: t("git.menu.branchNamePrompt"),
        value: repositoryStatus.value?.branch || localBranches[0]?.value || "",
        options: localBranches,
      },
      { key: "newName", label: t("git.menu.renameBranchPrompt"), value: "" },
    ],
    async ({ branch, newName }) => {
      return await runGit(["branch", "-m", branch, newName]);
    },
  );
}

async function openDeleteBranchDialog() {
  const deletableBranches = branches.value
    .filter((branch) => !branch.remote && !branch.current)
    .map((branch) => ({ label: branch.name, value: branch.name }));
  if (!deletableBranches.length) {
    reportGitStatus(t("git.menu.noDeletableBranches"), "error");
    return;
  }
  openGitActionDialog(
    t("git.menu.deleteBranch"),
    t("git.menu.deleteBranch"),
    [{
      key: "branch",
      label: t("git.menu.deleteBranchPrompt"),
      value: deletableBranches[0].value,
      options: deletableBranches,
    }],
    async ({ branch }) => {
      if (!window.confirm(t("git.menu.deleteBranchConfirm", { name: branch }))) return false;
      return await runGit(["branch", "-d", branch]);
    },
  );
}

async function openPublishBranchDialog() {
  const branchName = currentLocalBranch.value?.name;
  if (!branchName || !canPublishCurrentBranch.value) return;
  let remotes: string[];
  try {
    remotes = await getRemoteNames();
  } catch (error) {
    reportMenuSetupError(error);
    return;
  }
  if (!remotes.length) {
    reportGitStatus(t("git.menu.noRemotes"), "error");
    return;
  }
  openGitActionDialog(
    t("git.menu.publishBranch"),
    t("git.menu.publishBranch"),
    [{
      key: "remote",
      label: t("git.menu.remoteNamePrompt"),
      value: remotes[0],
      options: remotes.map((remote) => ({ label: remote, value: remote })),
    }],
    async ({ remote }) => {
      const current = currentLocalBranch.value;
      if (!current || current.name !== branchName || current.upstream) {
        commandOutput.value = t("git.menu.publishRequiresCurrentUnpublished");
        reportGitStatus(commandOutput.value, "error");
        return false;
      }
      return await runGit(["push", "--set-upstream", remote, current.name]);
    },
    t("git.menu.publishBranchDescription", { branch: branchName }),
  );
}

async function openRemoteDialog(
  operation: "pull" | "push" | "delete-branch" | "add" | "remove" | "push-tags",
) {
  let remotes: string[];
  try {
    remotes = await getRemoteNames();
  } catch (error) {
    reportMenuSetupError(error);
    return;
  }
  if ((operation === "remove" || operation === "pull" || operation === "push" ||
      operation === "delete-branch" ||
      operation === "push-tags") && !remotes.length) {
    reportGitStatus(t("git.menu.noRemotes"), "error");
    return;
  }
  const remoteOptions = remotes.map((remote) => ({ label: remote, value: remote }));
  const fields: GitActionField[] = [];
  if (operation === "add") {
    fields.push(
      { key: "name", label: t("git.menu.remoteNamePrompt"), value: "origin" },
      { key: "url", label: t("git.menu.remoteUrlPrompt"), value: "" },
    );
  } else {
    fields.push({
      key: "remote",
      label: t("git.menu.remoteNamePrompt"),
      value: remotes[0] || "",
      options: remoteOptions,
    });
  }
  if (operation === "pull" || operation === "push") {
    const branchOptions = branchDialogOptions(false);
    fields.push({
      key: "branch",
      label: t("git.menu.branchNamePrompt"),
      value: repositoryStatus.value?.branch || branchOptions[0]?.value || "",
      options: branchOptions.length ? branchOptions : undefined,
    });
  } else if (operation === "delete-branch") {
    fields.push({
      key: "branch",
      label: t("git.menu.deleteRemoteBranchPrompt"),
      value: "",
    });
  }
  const titleKey = {
    pull: "git.menu.pullFrom",
    push: "git.menu.pushTo",
    "delete-branch": "git.menu.deleteRemoteBranch",
    add: "git.menu.addRemote",
    remove: "git.menu.removeRemote",
    "push-tags": "git.menu.pushTags",
  }[operation];
  openGitActionDialog(t(titleKey), t(titleKey), fields, async ({ remote, branch, name, url }) => {
    if (operation === "add") {
    return await runGit(["remote", "add", name, url]);
    } else if (operation === "remove") {
    if (!window.confirm(t("git.menu.removeRemoteConfirm", { name: remote }))) return false;
    return await runGit(["remote", "remove", remote]);
    } else if (operation === "delete-branch") {
    if (!window.confirm(t("git.menu.deleteRemoteBranchConfirm", { name: `${remote}/${branch}` }))) return false;
    return await runGit(["push", remote, "--delete", branch]);
    } else if (operation === "push-tags") {
      return await runGit(["push", remote, "--tags"]);
    } else {
      return await runGit([operation, remote, branch]);
    }
  });
}

async function openStashDialog(action: "apply" | "pop" | "drop") {
  let stashes: Array<{ label: string; value: string }>;
  try {
    stashes = await getStashOptions();
  } catch (error) {
    reportMenuSetupError(error);
    return;
  }
  if (!stashes.length) {
    reportGitStatus(t("git.menu.noStashes"), "error");
    return;
  }
  openGitActionDialog(
    t(action === "drop" ? "git.menu.dropStash" : action === "pop" ? "git.menu.popStash" : "git.menu.applyStash"),
    t(action === "drop" ? "git.menu.dropStash" : action === "pop" ? "git.menu.popStash" : "git.menu.applyStash"),
    [{
      key: "stash",
      label: t("git.menu.stashRefPrompt"),
      value: stashes[0].value,
      options: stashes,
    }],
    async ({ stash }) => {
      if (action === "drop" && !window.confirm(t("git.menu.dropStashConfirm", { name: stash }))) return false;
      return await runGit(["stash", action, stash]);
    },
  );
}

async function openDeleteTagDialog(remote = false) {
  let tags: Array<{ label: string; value: string }> = [];
  try {
    if (!remote) tags = await getTagOptions();
  } catch (error) {
    reportMenuSetupError(error);
    return;
  }
  if (!remote && !tags.length) {
    reportGitStatus(t("git.menu.noTags"), "error");
    return;
  }
  let remotes: string[] = [];
  try {
    if (remote) remotes = await getRemoteNames();
  } catch (error) {
    reportMenuSetupError(error);
    return;
  }
  if (remote && !remotes.length) {
    reportGitStatus(t("git.menu.noRemotes"), "error");
    return;
  }
  const fields: GitActionField[] = [
    ...(remote
      ? [{
          key: "remote",
          label: t("git.menu.remoteNamePrompt"),
          value: remotes[0],
          options: remotes.map((item) => ({ label: item, value: item })),
        }]
      : []),
    {
      key: "tag",
      label: remote ? t("git.menu.deleteRemoteTagPrompt") : t("git.menu.deleteTagPrompt"),
      value: tags[0]?.value || "",
      options: remote ? undefined : tags,
    },
  ];
  const title = t(remote ? "git.menu.deleteRemoteTag" : "git.menu.deleteTag");
  openGitActionDialog(title, title, fields, async ({ remote: remoteName, tag }) => {
    if (remote) {
      if (!window.confirm(t("git.menu.deleteRemoteTagConfirm", { name: `${remoteName}/${tag}` }))) return false;
      return await runGit(["push", remoteName, `:refs/tags/${tag}`]);
    } else {
      if (!window.confirm(t("git.menu.deleteTagConfirm", { name: tag }))) return false;
      return await runGit(["tag", "-d", tag]);
    }
  });
}

async function openTagCreationDialog() {
  let tags: Array<{ label: string; value: string }>;
  try {
    tags = await getTagOptions();
  } catch (error) {
    reportMenuSetupError(error);
    return;
  }
  const branchesAndTags = [
    { label: "HEAD", value: "HEAD" },
    ...branchDialogOptions(),
    ...tags,
  ];
  openGitActionDialog(
    t("git.menu.createTag"),
    t("git.menu.createTag"),
    [
      { key: "tag", label: t("git.menu.tagNamePrompt"), value: "" },
      { key: "target", label: t("git.menu.tagTargetPrompt"), value: "HEAD", options: branchesAndTags },
    ],
    async ({ tag, target }) => {
      return await runGit(["tag", tag, target || "HEAD"]);
    },
  );
}

async function openStashCreationDialog(mode: "all" | "include-untracked" | "staged") {
  if (mode === "staged") {
    await runGit(["stash", "push", "--staged"]);
    return;
  }
  const fields: GitActionField[] = [
    { key: "message", label: t("git.menu.stashMessagePrompt"), value: "", optional: true },
  ];
  openGitActionDialog(
    t(mode === "all" ? "git.menu.stash" : "git.menu.stashIncludeUntracked"),
    t("git.menu.stash"),
    fields,
    async ({ message }) => {
      return await runGit([
        "stash",
        "push",
        ...(mode === "include-untracked" ? ["--include-untracked"] : []),
        ...(message ? ["-m", message] : []),
      ]);
    },
  );
}

async function commitWithOptions(
  options: { amend?: boolean; noVerify?: boolean; sign?: boolean; includeAll?: boolean } = {},
) {
  if (options.includeAll ? !changedFiles.value.length : !stagedFiles.value.length) {
    return;
  }
  const message = commitMessage.value.trim();
  if (!message) {
    alert(t("git.menu.commitMessageRequired"));
    focusCommitMessage(true);
    return;
  }

  if (options.includeAll && !(await runGit(["add", "--all"]))) return;
  const args = ["commit"];
  if (options.amend) args.push("--amend");
  if (options.noVerify) args.push("--no-verify");
  if (options.sign) args.push("-S");
  args.push("-m", message);
  if (await runGit(args)) commitMessage.value = "";
}

function toggleSelectedFile(group: "staged" | "unstaged", path: string) {
  const next = new Set(selectedFiles.value);
  const key = `${group}:${path}`;
  if (next.has(key)) next.delete(key);
  else next.add(key);
  selectedFiles.value = next;
}

function isFileSelected(group: "staged" | "unstaged", path: string) {
  return selectedFiles.value.has(`${group}:${path}`);
}

const selectedUnstagedFiles = computed(() =>
  unstagedFiles.value
    .filter((file) => selectedFiles.value.has(`unstaged:${file.path}`))
    .map((file) => file.path),
);
const selectedStagedFiles = computed(() =>
  stagedFiles.value
    .filter((file) => selectedFiles.value.has(`staged:${file.path}`))
    .map((file) => file.path),
);

async function stageFiles(paths: string[]) {
  if (!paths.length) return;
  if (await runGit(["add", "--", ...paths])) {
    const next = new Set(selectedFiles.value);
    paths.forEach((path) => next.delete(`unstaged:${path}`));
    selectedFiles.value = next;
  }
}

async function unstageFiles(paths: string[]) {
  if (!paths.length) return;
  if (await runGit(["restore", "--staged", "--", ...paths])) {
    const next = new Set(selectedFiles.value);
    paths.forEach((path) => next.delete(`staged:${path}`));
    selectedFiles.value = next;
  }
}

async function runSynchronize() {
  const pulled = await runGit(["pull"]);
  if (pulled) await runGit(["push"]);
}

async function runCommitAction() {
  const action = activeCommitAction.value;
  if (action === "stage-all") {
    await stageAllChanges();
    return;
  }
  if (action === "sync") {
    await runSynchronize();
    return;
  }
  if (!stagedFiles.value.length) {
    if (unstagedFiles.value.length) {
      commandOutput.value = t("git.stageFilesBeforeCommit");
      reportGitStatus(commandOutput.value, "error");
      expandedSections.value = new Set([...expandedSections.value, "changes", "working-tree"]);
    }
    return;
  }

  const message =
    commitMessage.value.trim() ||
    promptGitValue(t("git.menu.commitMessagePrompt"));
  if (!message) return;

  const args = ["commit"];
  if (action === "amend") args.push("--amend");
  args.push("-m", message);
  if (!(await runGit(args))) return;

  commitMessage.value = "";
  selectedCommitAction.value = null;
  if (action === "commit-push") await runGit(["push"]);
}

function selectCommitAction(action: CommitAction) {
  selectedCommitAction.value = action;
  isCommitActionMenuOpen.value = false;
}

async function discardStashes() {
  if (window.confirm(t("git.menu.clearStashesConfirm"))) {
    await runGit(["stash", "clear"]);
  }
}

async function undoLastCommit() {
  if (
    commits.value.length &&
    window.confirm(t("git.menu.undoLastCommitConfirm"))
  ) {
    await runGit(["reset", "--soft", "HEAD~1"]);
  }
}

function focusCommitMessage(highlight = false) {
  if (!isSectionExpanded("changes")) toggleSection("changes");
  requestAnimationFrame(() => {
    const input = commitMessageInput.value;
    input?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
    if (highlight) {
      isCommitMessageHighlighted.value = true;
      if (commitMessageHighlightTimer !== undefined) {
        window.clearTimeout(commitMessageHighlightTimer);
      }
      commitMessageHighlightTimer = window.setTimeout(() => {
        isCommitMessageHighlighted.value = false;
        commitMessageHighlightTimer = undefined;
      }, 1800);
    }
  });
}

function showHistory() {
  if (!props.workspace?.id || !currentRoot.value) return;
  emit("open-git-history", {
    workspaceId: props.workspace.id,
    rootPath: currentRoot.value,
  });
}

function discardCommands(file: ChangedFile): string[][] {
  const pathspec = `:(literal)${file.path}`;
  if (file.code === "??") return [["clean", "-fd", "--", pathspec]];
  if (!commits.value.length) {
    return [
      ["reset", "--", pathspec],
      ["clean", "-fd", "--", pathspec],
    ];
  }
  return [["restore", "--source=HEAD", "--staged", "--worktree", "--", pathspec]];
}

async function runDiscardCommands(commands: string[][]): Promise<boolean> {
  if (!currentRoot.value || isRunningCommand.value) return false;
  const rootPath = currentRoot.value;
  isRunningCommand.value = true;
  commandOutput.value = "";
  let succeeded = false;
  try {
    for (const args of commands) {
      const command = `git ${args.join(" ")}`;
      logGit("trace", command, t("git.output.commandStarted"));
      const output = await invoke<string>("git_workspace_command", { rootPath, args });
      if (output) logGit("debug", command, output);
    }
    commandOutput.value = t("git.discardSucceeded");
    logGit("info", commands.map((args) => `git ${args.join(" ")}`).join(" && "), commandOutput.value);
    succeeded = true;
    if (props.workspace) {
      try {
        const loadedWorkspace = await loadWorkspaceProject(rootPath);
        emit("reload-workspace", loadedWorkspace);
      } catch (error) {
        commandOutput.value = `${t("git.reloadFailed")}: ${String(error)}`;
        logGit("error", "git refresh workspace", commandOutput.value);
        succeeded = false;
      }
    }
    return true;
  } catch (error) {
    commandOutput.value = String(error);
    logGit("error", commands.map((args) => `git ${args.join(" ")}`).join(" && "), commandOutput.value);
    return false;
  } finally {
    await refresh();
    isRunningCommand.value = false;
    reportGitStatus(
      succeeded ? t("git.discardSucceeded") : commandOutput.value || t("git.commandFailed"),
      succeeded ? "success" : "error",
    );
  }
}

async function discardChange(file: ChangedFile) {
  const confirmed = window.confirm(
    t("git.confirmDiscardFile", { path: file.path }),
  );
  if (!confirmed || !currentRoot.value || isRunningCommand.value) return;

  await runDiscardCommands(discardCommands(file));
}

async function discardAllChanges() {
  if (
    !changedFiles.value.length ||
    isRunningCommand.value ||
    !window.confirm(t("git.confirmDiscardAll"))
  ) {
    return;
  }

  const filesToDiscard = [...changedFiles.value];
  await runDiscardCommands(filesToDiscard.flatMap(discardCommands));
}

async function stageAllChanges() {
  await stageFiles(unstagedFiles.value.map((file) => file.path));
}

async function unstageAllChanges() {
  await unstageFiles(stagedFiles.value.map((file) => file.path));
}

function closeMenusOnOutsidePointer(event: PointerEvent) {
  if (!(event.target instanceof Element)) return;
  if (!event.target.closest(".git-actions-menu")) isActionsMenuOpen.value = false;
}

function handleGitMenuEscape(event: KeyboardEvent) {
  if (event.key !== "Escape") return;
  if (gitActionDialog.value) closeGitActionDialog();
  else isActionsMenuOpen.value = false;
}

function tokenizeCommand(input: string): string[] {
  const args: string[] = [];
  let token = "";
  let quote = "";
  let escaped = false;
  for (const character of input.trim()) {
    if (escaped) {
      token += character;
      escaped = false;
    } else if (character === "\\" && quote !== "'") {
      escaped = true;
    } else if (quote) {
      if (character === quote) quote = "";
      else token += character;
    } else if (character === "'" || character === '"') {
      quote = character;
    } else if (/\s/.test(character)) {
      if (token) args.push(token);
      token = "";
    } else {
      token += character;
    }
  }
  if (escaped || quote) throw new Error(t("git.invalidCommandQuotes"));
  if (token) args.push(token);
  if (!args.length) throw new Error(t("git.commandRequired"));
  return args;
}

async function runCustomCommand() {
  try {
    await runGit(tokenizeCommand(commandInput.value));
  } catch (error) {
    commandOutput.value = String(error);
    reportGitStatus(commandOutput.value, "error");
  }
}

watch(
  () => [props.workspace?.id, currentRoot.value],
  () => {
    statusRequestId += 1;
    repositoryStatus.value = null;
    commandOutput.value = "";
    void refresh(true);
  },
  { immediate: true },
);

onMounted(() => {
  document.addEventListener("pointerdown", closeMenusOnOutsidePointer);
  document.addEventListener("keydown", handleGitMenuEscape);
  autoFetchTimer = window.setInterval(() => {
    void refresh(true);
  }, 120_000);
});

onUnmounted(() => {
  document.removeEventListener("pointerdown", closeMenusOnOutsidePointer);
  document.removeEventListener("keydown", handleGitMenuEscape);
  if (autoFetchTimer !== undefined) window.clearInterval(autoFetchTimer);
  if (commitMessageHighlightTimer !== undefined) {
    window.clearTimeout(commitMessageHighlightTimer);
  }
  statusRequestId += 1;
});
</script>

<template>
  <section class="git-panel">
    <div v-if="!workspace" class="git-empty-state">
      {{ t("git.noWorkspace") }}
    </div>
    <template v-else>
      <div v-if="!props.workspace.projectPathSelected || !currentRoot" class="git-empty-state">
        <p>{{ t("git.folderRequired") }}</p>
        <button class="git-primary-button" type="button" @click="chooseWorkspaceFolder">
          <PhFolderOpen :size="16" />
          {{ t("git.chooseFolder") }}
        </button>
      </div>
      <template v-else-if="currentRoot">
        <section class="git-section git-repository-section">
          <header class="git-section-heading">
            <button
              class="git-section-toggle"
              type="button"
              :aria-expanded="isSectionExpanded('repository')"
              @click="toggleSection('repository')"
            >
              <PhCaretDown v-if="isSectionExpanded('repository')" :size="13" />
              <PhCaretRight v-else :size="13" />
              <h2>{{ t("sidebar.git") }}</h2>
            </button>
            <div class="git-header-actions">
              <button class="git-icon-button" type="button" @click="chooseWorkspaceFolder" :title="t('git.changeFolder')" :aria-label="t('git.changeFolder')">
                <PhFolderOpen :size="15" />
              </button>
              <button class="git-icon-button" type="button" @click="reloadFromDisk" :title="t('git.reloadFromDisk')" :aria-label="t('git.reloadFromDisk')">
                <PhFileText :size="15" />
              </button>
              <button class="git-icon-button" type="button" :disabled="isLoading" @click="refresh(true)" :title="t('git.refresh')" :aria-label="t('git.refresh')">
                <PhArrowClockwise :size="15" />
              </button>
            </div>
          </header>
          <div v-if="isSectionExpanded('repository')" class="git-section-content">
            <p v-if="workspace">{{ workspace.name }}</p>
            <div class="git-root-path" :title="currentRoot">{{ currentRoot }}</div>
            <div v-if="canInitialize" class="git-empty-state">
              <p>{{ t("git.notInitialized") }}</p>
              <button
                class="git-primary-button git-init-button"
                type="button"
                :disabled="isRunningCommand"
                @click="runGit(['init'])"
              >
                <PhGitBranch :size="16" />
                {{ t("git.initialize") }}
              </button>
            </div>
          </div>
        </section>
        <template v-if="repositoryStatus?.isRepository">
          <section class="git-section">
            <header class="git-section-heading git-changes-heading">
              <button
                class="git-section-toggle"
                type="button"
                :aria-expanded="isSectionExpanded('changes')"
                @click="toggleSection('changes')"
              >
                <PhCaretDown v-if="isSectionExpanded('changes')" :size="13" />
                <PhCaretRight v-else :size="13" />
                <h3>{{ t("git.changes") }}</h3>
              </button>
              <div class="git-changes-actions">
                <div class="git-hover-actions">
                  <button class="git-icon-button" type="button" :title="t('git.commit')" :aria-label="t('git.commit')" @click="focusCommitMessage">
                    <PhGitCommit :size="15" />
                  </button>
                  <button class="git-icon-button" type="button" :title="t('git.history')" :aria-label="t('git.history')" @click="showHistory">
                    <PhClock :size="15" />
                  </button>
                  <button class="git-icon-button" type="button" :disabled="isLoading" :title="t('git.refresh')" :aria-label="t('git.refresh')" @click="refresh()">
                    <PhArrowClockwise :size="15" />
                  </button>
                  <div class="git-actions-menu">
                    <button class="git-icon-button" type="button" :aria-expanded="isActionsMenuOpen" :title="t('git.moreActions')" :aria-label="t('git.moreActions')" @click.stop="isActionsMenuOpen = !isActionsMenuOpen">
                      <PhDotsThree :size="18" />
                    </button>
                    <div v-if="isActionsMenuOpen" class="git-context-menu" @click.stop>
                      <button class="git-menu-action" type="button" :disabled="isRunningCommand || !repositoryStatus.hasRemote" @click="runGit(['pull']); isActionsMenuOpen = false">{{ t("git.pull") }}</button>
                      <button class="git-menu-action" type="button" :disabled="isRunningCommand || !repositoryStatus.hasRemote" @click="runGit(['push']); isActionsMenuOpen = false">{{ t("git.push") }}</button>
                      <button class="git-menu-action" type="button" :disabled="isRunningCommand || !canCheckoutBranch" @click="openBranchDialog('checkout')">{{ t("git.menu.checkout") }}</button>
                      <button class="git-menu-action" type="button" :disabled="isRunningCommand || !repositoryStatus.hasRemote" @click="runGit(['fetch']); isActionsMenuOpen = false">{{ t("git.fetch") }}</button>

                      <details class="git-menu-group">
                        <summary>{{ t("git.menu.changes") }}</summary>
                        <button class="git-menu-action" type="button" :disabled="isRunningCommand || !unstagedFiles.length" @click="stageAllChanges(); isActionsMenuOpen = false">{{ t("git.menu.stageAllChanges") }}</button>
                        <button class="git-menu-action" type="button" :disabled="isRunningCommand || !stagedFiles.length" @click="unstageAllChanges(); isActionsMenuOpen = false">{{ t("git.menu.unstageAllChanges") }}</button>
                        <button class="git-menu-action git-menu-danger" type="button" :disabled="isRunningCommand || !changedFiles.length" @click="discardAllChanges(); isActionsMenuOpen = false">{{ t("git.menu.discardAllChanges") }}</button>
                      </details>
                      <details class="git-menu-group">
                        <summary>{{ t("git.menu.commit") }}</summary>
                        <details class="git-menu-subgroup">
                          <summary>{{ t("git.menu.commit") }}</summary>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !stagedFiles.length" @click="commitWithOptions(); isActionsMenuOpen = false">{{ t("git.menu.commit") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !stagedFiles.length" @click="commitWithOptions(); isActionsMenuOpen = false">{{ t("git.menu.commitStaged") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !changedFiles.length" @click="commitWithOptions({ includeAll: true }); isActionsMenuOpen = false">{{ t("git.menu.commitAll") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !commits.length" @click="undoLastCommit(); isActionsMenuOpen = false">{{ t("git.menu.undoLastCommit") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand" @click="runGit(['rebase', '--abort']); isActionsMenuOpen = false">{{ t("git.menu.abortRebase") }}</button>
                        </details>
                        <details class="git-menu-subgroup">
                          <summary>{{ t("git.menu.amendGroup") }}</summary>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !stagedFiles.length" @click="commitWithOptions({ amend: true }); isActionsMenuOpen = false">{{ t("git.menu.amend") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !stagedFiles.length" @click="commitWithOptions({ amend: true }); isActionsMenuOpen = false">{{ t("git.menu.amendStaged") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !changedFiles.length" @click="commitWithOptions({ amend: true, includeAll: true }); isActionsMenuOpen = false">{{ t("git.menu.amendAll") }}</button>
                        </details>
                        <details class="git-menu-subgroup">
                          <summary>{{ t("git.menu.verifyGroup") }}</summary>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !stagedFiles.length" @click="commitWithOptions({ noVerify: true }); isActionsMenuOpen = false">{{ t("git.menu.commitNoVerify") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !stagedFiles.length" @click="commitWithOptions({ sign: true }); isActionsMenuOpen = false">{{ t("git.menu.signedCommit") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !changedFiles.length" @click="commitWithOptions({ sign: true, includeAll: true }); isActionsMenuOpen = false">{{ t("git.menu.signedCommitAll") }}</button>
                        </details>
                      </details>

                      <details class="git-menu-group">
                        <summary>{{ t("git.menu.sync") }}</summary>
                        <details class="git-menu-subgroup">
                          <summary>{{ t("git.pull") }}</summary>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !repositoryStatus.hasRemote" @click="runSynchronize(); isActionsMenuOpen = false">{{ t("git.menu.synchronize") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !repositoryStatus.hasRemote" @click="runGit(['pull']); isActionsMenuOpen = false">{{ t("git.pull") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !repositoryStatus.hasRemote" @click="runGit(['pull', '--rebase']); isActionsMenuOpen = false">{{ t("git.menu.pullRebase") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand" @click="openRemoteDialog('pull')">{{ t("git.menu.pullFrom") }}</button>
                        </details>
                        <details class="git-menu-subgroup">
                          <summary>{{ t("git.push") }}</summary>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !repositoryStatus.hasRemote" @click="runGit(['push']); isActionsMenuOpen = false">{{ t("git.push") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand" @click="openRemoteDialog('push')">{{ t("git.menu.pushTo") }}</button>
                        </details>
                        <details class="git-menu-subgroup">
                          <summary>{{ t("git.fetch") }}</summary>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !repositoryStatus.hasRemote" @click="runGit(['fetch']); isActionsMenuOpen = false">{{ t("git.fetch") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand" @click="runGit(['fetch', '--prune']); isActionsMenuOpen = false">{{ t("git.menu.fetchPrune") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !repositoryStatus.hasRemote" @click="fetchRemotes(); isActionsMenuOpen = false">{{ t("git.menu.fetchAll") }}</button>
                        </details>
                      </details>

                      <details class="git-menu-group">
                        <summary>{{ t("git.menu.branch") }}</summary>
                        <details class="git-menu-subgroup">
                          <summary>{{ t("git.menu.branchIntegrateGroup") }}</summary>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !canIntegrateBranch" @click="openBranchDialog('merge')">{{ t("git.menu.merge") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !canIntegrateBranch" @click="openBranchDialog('rebase')">{{ t("git.menu.rebase") }}</button>
                        </details>
                        <details class="git-menu-subgroup">
                          <summary>{{ t("git.menu.branchCreateGroup") }}</summary>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand" @click.stop="openCreateBranchDialog()">{{ t("git.createBranch") }}…</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand" @click="openCreateBranchDialog(true)">{{ t("git.menu.createBranchFrom") }}</button>
                        </details>
                        <details class="git-menu-subgroup">
                          <summary>{{ t("git.menu.branchManageGroup") }}</summary>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !branches.some((branch) => !branch.remote)" @click="openRenameBranchDialog()">{{ t("git.menu.renameBranch") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !branches.some((branch) => !branch.remote && !branch.current)" @click="openDeleteBranchDialog()">{{ t("git.menu.deleteBranch") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !repositoryStatus.hasRemote" @click="openRemoteDialog('delete-branch')">{{ t("git.menu.deleteRemoteBranch") }}</button>
                        </details>
                        <details class="git-menu-subgroup">
                          <summary>{{ t("git.menu.branchPublishGroup") }}</summary>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !canPublishCurrentBranch" :title="canPublishCurrentBranch ? t('git.menu.publishBranch') : t('git.menu.publishRequiresCurrentUnpublished')" @click="openPublishBranchDialog()">{{ t("git.menu.publishBranch") }}</button>
                        </details>
                      </details>

                      <details class="git-menu-group">
                        <summary>{{ t("git.menu.remote") }}</summary>
                        <button class="git-menu-action" type="button" :disabled="isRunningCommand" @click="openRemoteDialog('add')">{{ t("git.menu.addRemote") }}</button>
                        <button class="git-menu-action" type="button" :disabled="isRunningCommand || !repositoryStatus.hasRemote" @click="openRemoteDialog('remove')">{{ t("git.menu.removeRemote") }}</button>
                      </details>

                      <details class="git-menu-group">
                        <summary>{{ t("git.menu.stash") }}</summary>
                        <details class="git-menu-subgroup">
                          <summary>{{ t("git.menu.stashCreateGroup") }}</summary>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !changedFiles.length" @click="openStashCreationDialog('all')">{{ t("git.menu.stash") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !changedFiles.length" @click="openStashCreationDialog('include-untracked')">{{ t("git.menu.stashIncludeUntracked") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !stagedFiles.length" @click="openStashCreationDialog('staged')">{{ t("git.menu.stashStaged") }}</button>
                        </details>
                        <details class="git-menu-subgroup">
                          <summary>{{ t("git.menu.stashApplyGroup") }}</summary>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand" @click="openStashDialog('apply')">{{ t("git.menu.applyLatestStash") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand" @click="openStashDialog('apply')">{{ t("git.menu.applyStash") }}</button>
                        </details>
                        <details class="git-menu-subgroup">
                          <summary>{{ t("git.menu.stashPopGroup") }}</summary>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand" @click="openStashDialog('pop')">{{ t("git.menu.popLatestStash") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand" @click="openStashDialog('pop')">{{ t("git.menu.popStash") }}</button>
                        </details>
                        <details class="git-menu-subgroup">
                          <summary>{{ t("git.menu.stashManageGroup") }}</summary>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand" @click="openStashDialog('drop')">{{ t("git.menu.dropStash") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand" @click="discardStashes(); isActionsMenuOpen = false">{{ t("git.menu.clearStashes") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand" @click="runGit(['stash', 'list']); isActionsMenuOpen = false">{{ t("git.menu.listStashes") }}</button>
                        </details>
                      </details>

                      <details class="git-menu-group">
                        <summary>{{ t("git.menu.tags") }}</summary>
                        <details class="git-menu-subgroup">
                          <summary>{{ t("git.menu.tagManageGroup") }}</summary>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand" @click="openTagCreationDialog()">{{ t("git.menu.createTag") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand" @click="openDeleteTagDialog()">{{ t("git.menu.deleteTag") }}</button>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !repositoryStatus.hasRemote" @click="openDeleteTagDialog(true)">{{ t("git.menu.deleteRemoteTag") }}</button>
                        </details>
                        <details class="git-menu-subgroup">
                          <summary>{{ t("git.menu.tagPushGroup") }}</summary>
                          <button class="git-menu-action" type="button" :disabled="isRunningCommand || !repositoryStatus.hasRemote" @click="openRemoteDialog('push-tags')">{{ t("git.menu.pushTags") }}</button>
                        </details>
                      </details>
                    </div>
                  </div>
                  <button
                    v-if="changedFiles.length"
                    class="git-icon-button git-discard-all"
                    type="button"
                    :disabled="isRunningCommand"
                    :title="t('git.undoAllChanges')"
                    :aria-label="t('git.undoAllChanges')"
                    @click="discardAllChanges"
                  >
                    <PhArrowUUpLeft :size="15" />
                  </button>
                </div>
              </div>
            </header>
            <div v-if="isSectionExpanded('changes')" class="git-section-content">
              <textarea
                ref="commitMessageInput"
                v-model="commitMessage"
                class="git-commit-message"
                :class="{ 'is-highlighted': isCommitMessageHighlighted }"
                rows="2"
                :placeholder="t('git.commitMessage')"
              ></textarea>
              <div class="git-commit-control">
                <button
                  class="git-primary-button git-commit-button"
                  type="button"
                  :disabled="isRunningCommand || (activeCommitAction === 'stage-all' && !unstagedFiles.length) || (activeCommitAction === 'sync' && !repositoryStatus.hasRemote) || (activeCommitAction !== 'stage-all' && activeCommitAction !== 'sync' && (!commitMessage.trim() || !stagedFiles.length))"
                  @click="runCommitAction"
                >
                  {{ t(commitActionLabelKey) }}
                </button>
                <div class="git-commit-action-picker">
                  <button
                    class="git-primary-button git-commit-action-toggle"
                    type="button"
                    :aria-expanded="isCommitActionMenuOpen"
                    :aria-label="t('git.commitActionOptions')"
                    :title="t('git.commitActionOptions')"
                    @click="isCommitActionMenuOpen = !isCommitActionMenuOpen"
                  >
                    <PhCaretDown :size="13" />
                  </button>
                  <div v-if="isCommitActionMenuOpen" class="git-commit-action-menu">
                    <div class="git-commit-action-group">
                      <span>{{ t("git.commitActionGroupCommit") }}</span>
                      <button type="button" :class="{ selected: activeCommitAction === 'commit' }" @click="selectCommitAction('commit')">{{ t("git.commit") }}</button>
                      <button type="button" :class="{ selected: activeCommitAction === 'amend' }" @click="selectCommitAction('amend')">{{ t("git.menu.amend") }}</button>
                    </div>
                    <div class="git-commit-action-group">
                      <span>{{ t("git.commitActionGroupSync") }}</span>
                      <button type="button" :class="{ selected: activeCommitAction === 'commit-push' }" @click="selectCommitAction('commit-push')">{{ t("git.menu.commitAndPush") }}</button>
                      <button type="button" :class="{ selected: activeCommitAction === 'sync' }" @click="selectCommitAction('sync')">{{ t("git.menu.synchronize") }}</button>
                    </div>
                  </div>
                </div>
              </div>

              <section class="git-working-tree">
                <header class="git-section-heading">
                  <button
                    class="git-section-toggle"
                    type="button"
                    :aria-expanded="isSectionExpanded('working-tree')"
                    @click="toggleSection('working-tree')"
                  >
                    <PhCaretDown v-if="isSectionExpanded('working-tree')" :size="13" />
                    <PhCaretRight v-else :size="13" />
                    <h4>{{ t("git.workingTree") }}</h4>
                  </button>
                  <span class="git-working-tree-count">{{ changedFiles.length }}</span>
                </header>
                <div v-if="isSectionExpanded('working-tree')" class="git-section-content">
                  <p v-if="!changedFiles.length" class="git-muted">{{ t("git.workingTreeClean") }}</p>
                  <template v-else>
                    <div class="git-file-group">
                      <div class="git-file-group-heading">
                        <h5>{{ t("git.stagedChanges") }}</h5>
                        <span>{{ stagedFiles.length }}</span>
                        <button
                          v-if="selectedStagedFiles.length"
                          class="git-secondary-button git-selection-action"
                          type="button"
                          :disabled="isRunningCommand"
                          @click="unstageFiles(selectedStagedFiles)"
                        >{{ t("git.unstageSelected", { count: selectedStagedFiles.length }) }}</button>
                      </div>
                      <div v-if="stagedFiles.length" class="git-files">
                        <div v-for="file in stagedFiles" :key="`staged:${file.path}`" class="git-changed-file">
                          <input
                            class="git-file-selection"
                            type="checkbox"
                            :checked="isFileSelected('staged', file.path)"
                            :aria-label="t('git.selectChange', { path: file.path })"
                            @change="toggleSelectedFile('staged', file.path)"
                          />
                          <code>{{ file.code }}</code>
                          <button class="git-change-path" type="button" :title="t('git.openDiff')" :disabled="isRunningCommand" @click="openChangeDiff(file.path)">{{ file.path }}</button>
                          <button type="button" :disabled="isRunningCommand" :title="t('git.unstageFile')" @click="unstageFiles([file.path])">−</button>
                          <button type="button" :disabled="isRunningCommand" :title="t('git.undoFileChanges')" :aria-label="t('git.undoFileChanges')" @click="discardChange(file)"><PhArrowUUpLeft :size="13" /></button>
                        </div>
                      </div>
                      <p v-else class="git-muted">{{ t("git.noStagedChanges") }}</p>
                    </div>

                    <div class="git-file-group">
                      <div class="git-file-group-heading">
                        <h5>{{ t("git.unstagedChanges") }}</h5>
                        <span>{{ unstagedFiles.length }}</span>
                        <button
                          v-if="selectedUnstagedFiles.length"
                          class="git-secondary-button git-selection-action"
                          type="button"
                          :disabled="isRunningCommand"
                          @click="stageFiles(selectedUnstagedFiles)"
                        >{{ t("git.stageSelected", { count: selectedUnstagedFiles.length }) }}</button>
                      </div>
                      <div v-if="unstagedFiles.length" class="git-files">
                        <div v-for="file in unstagedFiles" :key="`unstaged:${file.path}`" class="git-changed-file">
                          <input
                            class="git-file-selection"
                            type="checkbox"
                            :checked="isFileSelected('unstaged', file.path)"
                            :aria-label="t('git.selectChange', { path: file.path })"
                            @change="toggleSelectedFile('unstaged', file.path)"
                          />
                          <code>{{ file.code }}</code>
                          <button class="git-change-path" type="button" :title="t('git.openDiff')" :disabled="isRunningCommand" @click="openChangeDiff(file.path)">{{ file.path }}</button>
                          <button type="button" :disabled="isRunningCommand" :title="t('git.stageFile')" @click="stageFiles([file.path])">+</button>
                          <button type="button" :disabled="isRunningCommand" :title="t('git.undoFileChanges')" :aria-label="t('git.undoFileChanges')" @click="discardChange(file)"><PhArrowUUpLeft :size="13" /></button>
                        </div>
                      </div>
                      <p v-else class="git-muted">{{ t("git.noUnstagedChanges") }}</p>
                    </div>
                  </template>
                </div>
              </section>
            </div>
          </section>

          <section class="git-section git-history-section">
            <header class="git-section-heading">
              <button class="git-section-toggle" type="button" :aria-expanded="isSectionExpanded('history')" @click="toggleSection('history')">
                <PhCaretDown v-if="isSectionExpanded('history')" :size="13" />
                <PhCaretRight v-else :size="13" />
                <h3>{{ t("git.history") }}</h3>
              </button>
            </header>
            <div v-if="isSectionExpanded('history')" class="git-section-content">
              <p v-if="!commits.length" class="git-muted">{{ t("git.noCommits") }}</p>
              <pre v-else class="git-commit-graph">{{ repositoryStatus.graph }}</pre>
            </div>
          </section>

          <section class="git-section git-command-section">
            <header class="git-section-heading">
              <button class="git-section-toggle" type="button" :aria-expanded="isSectionExpanded('command')" @click="toggleSection('command')">
                <PhCaretDown v-if="isSectionExpanded('command')" :size="13" />
                <PhCaretRight v-else :size="13" />
                <h3>{{ t("git.advancedCommand") }}</h3>
              </button>
            </header>
            <div v-if="isSectionExpanded('command')" class="git-section-content">
              <form class="git-command-form" @submit.prevent="runCustomCommand">
                <span aria-hidden="true">git</span>
                <input v-model="commandInput" :placeholder="t('git.commandPlaceholder')" />
                <button type="submit" :disabled="isRunningCommand">{{ t("git.run") }}</button>
              </form>
            </div>
          </section>
        </template>
      </template>
    </template>
    <Teleport to="body">
      <div
        v-if="gitActionDialog"
        class="git-action-dialog-backdrop"
        @click.self="closeGitActionDialog"
      >
        <form
          class="git-action-dialog"
          role="dialog"
          aria-modal="true"
          :aria-label="gitActionDialog.title"
          @submit.prevent="submitGitActionDialog"
        >
          <header class="git-action-dialog-header">
            <h2>{{ gitActionDialog.title }}</h2>
            <button
              type="button"
              class="git-dialog-close"
              :aria-label="t('git.menu.cancel')"
              :disabled="gitActionDialogSubmitting"
              @click="closeGitActionDialog"
            >×</button>
          </header>
          <p v-if="gitActionDialog.description" class="git-action-dialog-description">
            {{ gitActionDialog.description }}
          </p>
          <label
            v-for="field in gitActionDialog.fields"
            :key="field.key"
            class="git-action-dialog-field"
          >
            <span>{{ field.label }}</span>
            <select
              v-if="field.options?.length"
              v-model="field.value"
              :disabled="gitActionDialogSubmitting"
            >
              <option
                v-for="option in field.options"
                :key="`${field.key}:${option.value}`"
                :value="option.value"
              >{{ option.label }}</option>
            </select>
            <input
              v-else
              v-model="field.value"
              :disabled="gitActionDialogSubmitting"
              autocomplete="off"
            />
          </label>
          <p v-if="gitActionDialogError" class="git-action-dialog-error" role="alert">
            {{ gitActionDialogError }}
          </p>
          <footer class="git-action-dialog-footer">
            <button
              class="git-secondary-button"
              type="button"
              :disabled="gitActionDialogSubmitting"
              @click="closeGitActionDialog"
            >{{ t("git.menu.cancel") }}</button>
            <button
              class="git-primary-button"
              type="submit"
              :disabled="gitActionDialogSubmitting"
            >{{ gitActionDialogSubmitting ? t("git.running") : gitActionDialog.submitLabel }}</button>
          </footer>
        </form>
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
.git-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  height: 100%;
  overflow: auto;
  padding: 16px 12px;
  color: var(--text-primary);
}
.git-panel-header,
.git-button-row,
.git-command-form,
.git-changes-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.git-panel-header,
.git-section-heading {
  justify-content: space-between;
}
.git-section-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.git-section-toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text-primary);
  text-align: left;
  cursor: pointer;
}
.git-section-toggle h2,
.git-section-toggle h3 {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 13px;
  font-weight: 650;
}
.git-section-toggle > svg {
  flex: 0 0 auto;
  color: var(--text-secondary);
}
.git-section-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.git-repository-section {
  padding-top: 0;
  border-top: 0;
}
.git-repository-section .git-section-content > p:first-child {
  margin: 0;
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 600;
}
.git-header-actions {
  display: flex;
  align-items: center;
  gap: 3px;
}
.git-header-actions .git-icon-button {
  border: 0;
  background: transparent;
  border-radius: 4px;
}
.git-header-actions .git-icon-button:hover:not(:disabled) {
  background: var(--surface-secondary);
  color: var(--text-primary);
}
.git-changes-actions {
  gap: 5px;
  flex: 0 0 auto;
}
.git-changes-actions .git-icon-button {
  border: 0;
  background: transparent;
  border-radius: 4px;
}
.git-changes-actions .git-icon-button:hover:not(:disabled) {
  background: var(--surface-secondary);
  color: var(--text-primary);
}
.git-discard-all {
  order: -1;
  width: 24px;
  height: 24px;
}
.git-section h3 {
  margin: 0;
  font-size: 13px;
  font-weight: 650;
}
.git-panel-header p,
.git-muted,
.git-message {
  margin: 4px 0 0;
  color: var(--text-secondary);
  font-size: 11px;
  overflow-wrap: anywhere;
}
.git-icon-button,
.git-secondary-button,
.git-primary-button,
.git-command-form button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  background: var(--surface-secondary);
  color: var(--text-primary);
  font-size: 11px;
  cursor: pointer;
}
.git-changed-file .git-change-path {
  overflow: hidden;
  width: 100%;
  min-width: 0;
  height: auto;
  padding: 2px 0;
  border: 0;
  background: transparent;
  color: var(--text-primary);
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.git-changed-file .git-change-path:hover:not(:disabled) {
  color: var(--accent-color);
}
.git-icon-button {
  width: 24px;
  height: 24px;
  padding: 0;
}
.git-secondary-button,
.git-primary-button,
.git-command-form button {
  min-height: 29px;
  padding: 0 9px;
}
.git-primary-button {
  border-color: var(--accent-color);
  background: var(--accent-color);
  color: var(--accent-text, #fff);
}
.git-init-button {
  align-self: flex-start;
}
.git-icon-button:disabled,
.git-secondary-button:disabled,
.git-primary-button:disabled,
.git-command-form button:disabled {
  opacity: 0.5;
  cursor: default;
}
.git-empty-state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  color: var(--text-secondary);
  font-size: 12px;
}
.git-empty-state p {
  margin: 0;
}
.git-root-path {
  overflow: hidden;
  color: var(--text-secondary);
  font: 10px/1.4 monospace;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.git-section {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding-top: 11px;
  border-top: 1px solid var(--border-color);
}
.git-hover-actions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  opacity: 1;
  pointer-events: auto;
}
.git-actions-menu {
  position: static;
}
.git-changes-heading {
  position: relative;
}
.git-context-menu {
  position: absolute;
  top: 100%;
  right: 0;
  z-index: 30;
  display: flex;
  flex-direction: column;
  width: min(260px, calc(100vw - 48px), calc(100% - 8px));
  box-sizing: border-box;
  max-height: min(70vh, 520px);
  overflow: auto;
  padding: 5px;
  border: 1px solid var(--border-color);
  border-radius: 7px;
  background: var(--surface-primary, var(--bg-card));
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.32);
}
.git-menu-group {
  display: flex;
  flex-direction: column;
}
.git-menu-group > summary {
  padding: 7px 8px;
  border-radius: 4px;
  color: var(--text-primary);
  font-size: 11px;
  font-weight: 650;
  cursor: pointer;
  list-style: none;
}
.git-menu-group > summary::-webkit-details-marker,
.git-menu-subgroup > summary::-webkit-details-marker {
  display: none;
}
.git-menu-group > summary::before,
.git-menu-subgroup > summary::before {
  display: inline-block;
  width: 14px;
  color: var(--text-secondary);
  content: "›";
}
.git-menu-group[open] > summary::before,
.git-menu-subgroup[open] > summary::before {
  content: "⌄";
}
.git-menu-group > summary:hover,
.git-menu-subgroup > summary:hover,
.git-menu-action:hover:not(:disabled) {
  background: var(--bg-hover, rgba(128, 128, 128, 0.15));
}
.git-menu-subgroup {
  margin-left: 8px;
  border-left: 1px solid var(--border-color);
}
.git-menu-subgroup > summary {
  padding: 6px 7px;
  border-radius: 4px;
  color: var(--text-secondary);
  font-size: 10px;
  cursor: pointer;
  list-style: none;
}
.git-context-menu > .git-menu-action {
  padding-left: 9px;
}
.git-menu-action {
  width: 100%;
  min-height: 28px;
  padding: 5px 9px 5px 22px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--text-primary);
  font: inherit;
  font-size: 11px;
  text-align: left;
  cursor: pointer;
}
.git-menu-action:disabled {
  opacity: 0.45;
  cursor: default;
}
.git-menu-action.git-menu-danger {
  color: var(--error-color, #e66);
}
.git-menu-divider {
  height: 1px;
  margin: 4px 7px;
  background: var(--border-color);
}
.git-action-dialog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2147483647 !important;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(0, 0, 0, 0.48);
}
.git-action-dialog {
  display: flex;
  width: min(420px, 100%);
  flex-direction: column;
  gap: 14px;
  padding: 18px;
  border: 1px solid var(--border-color);
  border-radius: 9px;
  background: var(--surface-primary, var(--bg-card));
  box-shadow: 0 14px 48px rgba(0, 0, 0, 0.4);
  color: var(--text-primary);
}
.git-action-dialog-header,
.git-action-dialog-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.git-action-dialog-header h2 {
  margin: 0;
  font-size: 15px;
}
.git-action-dialog-description {
  margin: -4px 0 0;
  color: var(--text-secondary);
  font-size: 12px;
}
.git-dialog-close {
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--text-secondary);
  cursor: pointer;
  font-size: 21px;
}
.git-action-dialog-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: var(--text-secondary);
  font-size: 12px;
}
.git-action-dialog-field input,
.git-action-dialog-field select {
  width: 100%;
  min-height: 34px;
  box-sizing: border-box;
  padding: 6px 9px;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  background: var(--surface-secondary);
  color: var(--text-primary);
  font: inherit;
}
.git-action-dialog-error {
  margin: 0;
  color: var(--error-color, #e66);
  font-size: 12px;
  overflow-wrap: anywhere;
}
.git-action-dialog-footer {
  justify-content: flex-end;
}
.git-files,
.git-commits {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 11px;
}
.git-files > div,
.git-commits li {
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr) auto auto;
  gap: 7px;
  align-items: center;
  min-width: 0;
}
.git-changed-file {
  min-width: 0;
}
.git-file-selection {
  width: 13px;
  height: 13px;
  margin: 0;
  accent-color: var(--accent-color);
  cursor: pointer;
}
.git-changed-file button {
  min-width: 20px;
  height: 20px;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  background: var(--surface-secondary);
  color: var(--text-primary);
  cursor: pointer;
}
.git-changed-file button:disabled {
  opacity: 0.5;
  cursor: default;
}
.git-files span,
.git-commits span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.git-files code,
.git-commits code {
  color: var(--accent-color);
  font-size: 10px;
}
.git-button-row {
  flex-wrap: wrap;
}
.git-working-tree {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 8px;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  background: color-mix(in srgb, var(--surface-secondary) 45%, transparent);
}
.git-working-tree .git-section-heading {
  min-height: 22px;
}
.git-working-tree .git-section-toggle h4 {
  margin: 0;
  font-size: 11px;
  font-weight: 650;
}
.git-working-tree-count,
.git-file-group-heading > span {
  color: var(--text-secondary);
  font-size: 10px;
}
.git-file-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.git-file-group + .git-file-group {
  padding-top: 8px;
  border-top: 1px solid var(--border-color);
}
.git-file-group-heading {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 24px;
}
.git-file-group-heading h5 {
  margin: 0;
  color: var(--text-secondary);
  font-size: 10px;
  font-weight: 650;
}
.git-selection-action {
  min-height: 22px;
  margin-left: auto;
  padding: 0 6px;
  font-size: 10px;
}
.git-commit-control {
  display: flex;
  align-items: stretch;
  align-self: stretch;
  width: 100%;
  position: relative;
  gap: 1px;
}
.git-commit-button {
  flex: 1 1 auto;
  min-width: 0;
  border-radius: 5px 0 0 5px;
  justify-content: center;
  text-align: center;
}
.git-commit-action-picker {
  position: relative;
}
.git-commit-action-toggle {
  min-width: 28px;
  padding: 0 6px;
  border-radius: 0 5px 5px 0;
  border-left-color: color-mix(in srgb, var(--accent-text, #fff) 35%, var(--accent-color));
}
.git-commit-action-menu {
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  z-index: 31;
  display: flex;
  flex-direction: column;
  width: 230px;
  max-width: calc(100vw - 48px);
  padding: 5px;
  border: 1px solid var(--border-color);
  border-radius: 7px;
  background: var(--surface-primary, var(--bg-card));
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.32);
}
.git-commit-action-group {
  display: flex;
  flex-direction: column;
}
.git-commit-action-group + .git-commit-action-group {
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px solid var(--border-color);
}
.git-commit-action-group > span {
  padding: 5px 8px 3px;
  color: var(--text-secondary);
  font-size: 10px;
  font-weight: 650;
}
.git-commit-action-group button {
  min-height: 27px;
  padding: 4px 8px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--text-primary);
  font: inherit;
  font-size: 11px;
  text-align: left;
  cursor: pointer;
}
.git-commit-action-group button:hover,
.git-commit-action-group button.selected {
  background: var(--bg-hover, rgba(128, 128, 128, 0.15));
}
.git-commit-message {
  width: 100%;
  box-sizing: border-box;
  resize: vertical;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  padding: 7px;
  background: var(--surface-secondary);
  color: var(--text-primary);
  font: inherit;
  font-size: 11px;
}
.git-commit-message.is-highlighted {
  border-color: var(--accent-color);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-color) 32%, transparent);
  animation: git-commit-message-attention 0.45s ease-in-out 2;
}
@keyframes git-commit-message-attention {
  50% { background: color-mix(in srgb, var(--accent-color) 18%, var(--surface-secondary)); }
}
.git-commits li {
  grid-template-columns: auto minmax(0, 1fr);
}
.git-commits small {
  grid-column: 2;
  color: var(--text-secondary);
  font-size: 10px;
}
.git-commit-graph {
  max-height: 220px;
  overflow: auto;
  margin: 0;
  padding: 8px;
  border-radius: 5px;
  background: var(--surface-secondary);
  color: var(--text-primary);
  font: 10px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
  white-space: pre;
}
.git-file-tree {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11px;
}
.git-file-tree-entry {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  min-height: 21px;
  color: var(--text-secondary);
}
.git-file-tree-entry span {
  overflow: hidden;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--text-primary);
  font: inherit;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.git-command-form {
  min-width: 0;
  border: 1px solid var(--border-color);
  border-radius: 5px;
  padding-left: 7px;
  color: var(--text-secondary);
  font: 10px monospace;
}
.git-command-form input {
  flex: 1;
  min-width: 0;
  height: 28px;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--text-primary);
  font: inherit;
}
.git-command-form button {
  border: 0;
  border-radius: 0 4px 4px 0;
}
.git-command-output {
  max-height: 180px;
  overflow: auto;
  margin: 0;
  padding: 8px;
  border-radius: 5px;
  background: var(--surface-secondary);
  color: var(--text-primary);
  font: 10px/1.5 monospace;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.git-error {
  color: var(--error-color, #e66);
}
</style>
