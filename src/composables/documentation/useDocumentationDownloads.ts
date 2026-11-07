import { computed } from "vue";
import { showAppAlert } from "../app/useAppAlerts";
import { useI18n } from "../../i18n";
import { save, writeTextFile } from "../../utils/files/fileSystem";
import {
  documentationDownloads,
  downloadFormat,
  groupDocumentationDownloads,
  type DocumentationDownload,
} from "../../docs/downloads";
import type { DocumentationFilePayload } from "../../types/documentation/view";

export function useDocumentationDownloads(
  openFile: (payload: DocumentationFilePayload) => void,
) {
  const { t } = useI18n();
  const downloadGroups = computed(groupDocumentationDownloads);
  function downloadTitle(download: DocumentationDownload) {
    return download.label ? t(download.label) : download.title;
  }
  async function loadDocumentationFile(
    download: DocumentationDownload,
  ) {
    const response = await fetch(download.href);
    if (!response.ok) {
      throw new Error(
        `Unable to load ${download.fileName} (${response.status}).`,
      );
    }
    const contents = await response.text();
    if (downloadFormat(download) !== "md") {
      JSON.parse(contents);
    }
    return contents;
  }

  async function downloadDocumentationFile(
    download: DocumentationDownload,
  ) {
    const extension = download.fileName.split(".").pop() || "json";
    const description =
      extension === "cwsk"
        ? "Carteiro Workspace"
        : extension === "creq"
          ? "Carteiro Request"
          : extension === "cflow" || extension === "cflw"
            ? "Carteiro Flow"
            : extension === "md"
              ? "Markdown"
              : "Carteiro Environment";

    try {
      const filePath = await save({
        defaultPath: download.fileName,
        filters: [{ name: description, extensions: [extension] }],
      });
      if (!filePath) return;
      await writeTextFile(filePath, await loadDocumentationFile(download));
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      console.error("Unable to download documentation file.", error);
      showAppAlert(t("docs.alert.download"));
    }
  }

  async function openDocumentationFile(
    download: DocumentationDownload,
  ) {
    try {
      const contents = await loadDocumentationFile(download);
      const dependencyWorkspace = ["cflow", "cflw"].includes(
        downloadFormat(download),
      )
        ? documentationDownloads.find(
          (item) => item.fileName === "flow-runner-protocol-tests.cwsk",
        )
        : undefined;
      openFile({
        fileName: download.fileName,
        contents,
        dependencyWorkspaceContents: dependencyWorkspace
          ? await loadDocumentationFile(dependencyWorkspace)
          : undefined,
      });
    } catch (error) {
      console.error("Unable to open documentation file.", error);
      showAppAlert(t("docs.alert.download"));
    }
  }
  return {
    downloadGroups,
    downloadTitle,
    downloadFormat,
    downloadDocumentationFile,
    openDocumentationFile,
  };
}
