import type { Tab } from "../../../types/app/tab";
import { useI18n } from "../../../i18n";
import { showAppAlert } from "../../app/useAppAlerts";
import { join, open, save, supportsDirectoryWriting, writeTextFile } from "../../../utils/files/fileSystem";
import { createRequestPayload } from "../../../utils/files/requestFilePayload";
import {
  performFileOperation
} from "../useFileSessions";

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

export function useRequestFileExport() {
  const { t } = useI18n();
  let isSaveDialogOpen = false;

  async function saveRequestToFile(
    tab: Tab,
    mode: "preserve" | "values" = "preserve",
  ) {
    if (tab.documentation || isSaveDialogOpen) return;
    isSaveDialogOpen = true;

    try {
      const request = createRequestPayload(tab, mode);

      const requestPayload = {
        version: "1.0",
        savedAt: new Date().toISOString(),
        name: tab.name || "",
        request,
      };

      const jsonData = JSON.stringify(requestPayload, null, 2);

      // Sugere nome de arquivo baseado no título da aba ou no host/método
      let fileBaseName = "";
      if (tab.name && tab.name.trim()) {
        fileBaseName = tab.name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]/gi, "_");
      }

      if (!fileBaseName) {
        let parsedHost = "request";
        try {
          if (tab.url) {
            const formattedUrl = tab.url.startsWith("http")
              ? tab.url
              : `http://${tab.url}`;
            parsedHost =
              new URL(formattedUrl).hostname.replace(/\./g, "_") || "request";
          }
        } catch {
          /* ignore */
        }
        fileBaseName = `${tab.method.toLowerCase()}_${parsedHost}`;
      }

      const defaultFileName = `${fileBaseName}.creq`;

      const filePath = await save({
        defaultPath: defaultFileName,
        filters: [{ name: "Carteiro Request", extensions: ["creq"] }],
      });
      if (filePath) {
        await performFileOperation(filePath, "writing", () =>
          writeTextFile(filePath, jsonData),
        );
      }
    } catch (err) {
      showAppAlert(
        t("files.alert.saveRequest", { error: getErrorMessage(err) }),
      );
    } finally {
      isSaveDialogOpen = false;
    }
  }

  async function saveMultipleRequestsToFile(
    tabs: Tab[],
    mode: "preserve" | "values" = "preserve",
  ) {
    tabs = tabs.filter((tab) => !tab.documentation);
    if (tabs.length === 0 || isSaveDialogOpen) return;
    isSaveDialogOpen = true;

    try {
      if (!supportsDirectoryWriting()) {
        const path = await save({
          defaultPath: "requests.creq",
          filters: [{ name: "Carteiro Requests", extensions: ["creq"] }],
        });
        if (path) {
          await performFileOperation(path, "writing", () =>
            writeTextFile(path, JSON.stringify({
              version: "1.0",
              savedAt: new Date().toISOString(),
              requests: tabs.map((tab) => createRequestPayload(tab, mode)),
            }, null, 2)),
          );
        }
        return;
      }
      const directoryPath = await open({
        directory: true,
        multiple: false,
      });
      if (!directoryPath || Array.isArray(directoryPath)) return;

      const usedNames = new Set<string>();
      for (const tab of tabs) {
        const rawName =
          tab.name?.trim() || `${tab.method.toLowerCase()}_request`;
        const baseName =
          rawName.replace(/[^a-z0-9_-]/gi, "_").replace(/^_+|_+$/g, "") ||
          "request";
        let fileName = `${baseName}.creq`;
        let suffix = 2;

        while (usedNames.has(fileName)) {
          fileName = `${baseName}_${suffix}.creq`;
          suffix += 1;
        }
        usedNames.add(fileName);

        const payload = {
          version: "1.0",
          savedAt: new Date().toISOString(),
          name: tab.name || "",
          request: createRequestPayload(tab, mode),
        };
        const filePath = await join(directoryPath as string, fileName);
        await performFileOperation(filePath, "writing", () =>
          writeTextFile(filePath, JSON.stringify(payload, null, 2)),
        );
      }
    } catch (err) {
      showAppAlert(
        t("files.alert.saveRequests", { error: getErrorMessage(err) }),
      );
    } finally {
      isSaveDialogOpen = false;
    }
  }

  return { saveRequestToFile, saveMultipleRequestsToFile };
}
