import { ref } from "vue";
import {
  EXTERNAL_EXPORT_TARGETS,
  serializeExternalExport,
  type ExternalExportContext,
  type ExternalExportTarget,
} from "../../utils/files/external-export";
import { join, open, save, supportsDirectoryWriting, writeTextFile } from "../../utils/files/fileSystem";
import {
  findCredentialValues,
  redactCredentialValues,
} from "../../utils/security/credentialProtection";

export interface ExternalExportSelection {
  context: ExternalExportContext;
  name: string;
  payload: unknown;
}

function safeFileName(name: string) {
  const segments = name.split(/[\\/]/);
  if (
    segments.some(
      (segment) =>
        !segment ||
        segment === "." ||
        segment === ".." ||
        /[\u0000-\u001f]/.test(segment),
    )
  ) {
    throw new Error(`Invalid export filename: ${name}`);
  }
  return segments.join("-");
}

function extensionOf(name: string) {
  const extension = name.split(".").pop()?.toLowerCase();
  if (!extension || extension === name.toLowerCase()) {
    throw new Error(`The export file "${name}" has no extension.`);
  }
  return extension;
}

function suffixOf(name: string) {
  const lowerName = name.toLowerCase();
  const compoundSuffixes = [
    ".postman_collection.json",
    ".postman_environment.json",
    ".postman_globals.json",
    ".firecamp_collection.json",
    ".firecamp_environment.json",
    ".posting.yaml",
    ".posting.yml",
  ];
  return compoundSuffixes.find((suffix) => lowerName.endsWith(suffix)) ??
    `.${extensionOf(name)}`;
}

function ensureSuffix(path: string, suffix: string) {
  return path.toLowerCase().endsWith(suffix)
    ? path
    : `${path}${suffix}`;
}

export function useExternalExport() {
  const selection = ref<ExternalExportSelection | null>(null);
  const selectedTarget = ref<ExternalExportTarget>("postman");
  const isExporting = ref(false);
  const error = ref("");
  const credentialFindings = ref<string[]>([]);
  const includeCredentials = ref(false);

  function openExport(next: ExternalExportSelection) {
    selection.value = next;
    selectedTarget.value = EXTERNAL_EXPORT_TARGETS[0]?.id ?? "postman";
    error.value = "";
    credentialFindings.value = [
      ...new Set(findCredentialValues(next.payload).map((finding) => finding.path)),
    ];
    includeCredentials.value = false;
  }

  function closeExport() {
    if (isExporting.value) return;
    selection.value = null;
    error.value = "";
    credentialFindings.value = [];
    includeCredentials.value = false;
  }

  async function saveOneFile(file: { name: string; content: string }, targetLabel: string) {
    const name = safeFileName(file.name);
    const extension = extensionOf(name);
    const suffix = suffixOf(name);
    const path = await save({
      defaultPath: name,
      filters: [{ name: `${targetLabel} export`, extensions: [extension] }],
    });
    if (!path) return false;
    await writeTextFile(ensureSuffix(path, suffix), file.content);
    return true;
  }

  async function saveFilesToDirectory(
    files: Array<{ name: string; content: string }>,
  ) {
    if (!supportsDirectoryWriting()) {
      for (const file of files) {
        const saved = await saveOneFile(file, selectedTargetInfo().label);
        if (!saved) return false;
      }
      return true;
    }

    const directory = await open({
      directory: true,
      multiple: false,
      directoryAccess: "readwrite",
    });
    if (!directory || Array.isArray(directory)) return false;

    for (const file of files) {
      const name = safeFileName(file.name);
      const path = await join(directory, name);
      await writeTextFile(path, file.content);
    }
    return true;
  }

  function selectedTargetInfo() {
    const target = EXTERNAL_EXPORT_TARGETS.find(
      (item) => item.id === selectedTarget.value,
    );
    if (!target) throw new Error("Select a supported destination app.");
    return target;
  }

  async function confirmExport() {
    const current = selection.value;
    if (!current || isExporting.value) return;
    isExporting.value = true;
    error.value = "";
    try {
      const target = selectedTargetInfo();
      const files = serializeExternalExport(
        selectedTarget.value,
        current.context,
        includeCredentials.value
          ? current.payload
          : redactCredentialValues(current.payload),
      );
      if (!files.length) {
        throw new Error("The selected format produced no export files.");
      }

      const saved =
        files.length === 1
          ? await saveOneFile(files[0], target.label)
          : await saveFilesToDirectory(files);
      if (saved) selection.value = null;
    } catch (cause) {
      console.error("Unable to export to another API client.", cause);
      error.value = cause instanceof Error ? cause.message : String(cause);
    } finally {
      isExporting.value = false;
    }
  }

  return {
    selection,
    selectedTarget,
    isExporting,
    error,
    credentialFindings,
    includeCredentials,
    targets: EXTERNAL_EXPORT_TARGETS,
    openExport,
    closeExport,
    confirmExport,
  };
}
