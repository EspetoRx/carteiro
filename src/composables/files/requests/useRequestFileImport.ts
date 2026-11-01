import type { Tab } from "../../../types/app/tab";
import { useExternalImportReport } from "../useExternalImportReport";
import { useI18n } from "../../../i18n";
import { showAppAlert } from "../../app/useAppAlerts";
import { open, readTextFile } from "../../../utils/files/fileSystem";
import { createRequestPayload } from "../../../utils/files/requestFilePayload";
import { parseExternalFiles } from "../../../utils/files/external-import";
import { pickExternalFiles } from "../../../utils/files/external-import/pick";
import { isTabOpen } from "../../app/tab-bar/useTabs";
import {
  askFileAutoSave,
  performFileOperation,
  registerFileSession,
  rejectIfFileAlreadyOpen,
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

export function useRequestFileImport(options: { removeTabsFromMemory?: (tabIds: string[]) => void }) {
  const { t } = useI18n();
  const { reportImportWarnings } = useExternalImportReport();
  async function openRequestFile(
    addNewTab: (data: Partial<Tab>) => Tab | void,
    multiple = false,
  ) {
    try {
      const selectedPath = await open({
        multiple,
        filters: [{ name: "Carteiro Request", extensions: ["creq"] }],
      });

      if (selectedPath) {
        const selectedPaths = Array.isArray(selectedPath)
          ? selectedPath
          : [selectedPath];

        for (const selectedPathItem of selectedPaths) {
          const filePathStr = selectedPathItem as string;
          if (rejectIfFileAlreadyOpen(filePathStr)) continue;
          const content = await performFileOperation(
            filePathStr,
            "reading",
            () => readTextFile(filePathStr),
          );
          const parsed = JSON.parse(content);
          const requests = Array.isArray(parsed?.requests)
            ? parsed.requests
            : parsed?.request
              ? [parsed.request]
              : [];

          if (!requests.length || requests.some((request: unknown) =>
            !request || typeof request !== "object" ||
            !("method" in request) || typeof request.method !== "string" ||
            !("url" in request) || typeof request.url !== "string",
          )) {
            throw new Error("O arquivo selecionado não contém requisições válidas.");
          }
          const autoSave = await askFileAutoSave(filePathStr);
          const openedTabs: Tab[] = [];

          for (const req of requests) {
            // Nome do arquivo como fallback para o caso de arquivos sem título salvo
            const fileNameFallback =
              filePathStr
                .split(/[/\\]/)
                .pop()
                ?.replace(/\.(?:creq|json)$/i, "") || "Requisição";

            // Cadeia de fallback: salva no raiz -> salva no request -> nome do arquivo
            const tabName =
              parsed.name ||
              parsed.title ||
              req.name ||
              req.title ||
              fileNameFallback;

            const openedTab = addNewTab({
              name: req.name || parsed.name || tabName,
              method: req.method,
              protocol: req.protocol || "http",
              protocolConfig: req.protocolConfig,
              url: req.url,
              queryParams: req.queryParams,
              pathParams: req.pathParams,
              headerParams: req.headerParams,
              openApiOperation: req.openApiOperation,
              auth: req.auth,
              reqBody: req.body ?? req.reqBody ?? "",
              preRequestScript: req.preRequestScript,
              testScript: req.testScript,
              postRequestScript: req.postRequestScript,
            });
            if (openedTab) openedTabs.push(openedTab);
          }

          if (openedTabs.length > 0) {
            registerFileSession({
              id: `request:${filePathStr}`,
              path: filePathStr,
              kind: "request",
              autoSave,
              relatedIds: openedTabs.map((tab) => tab.id),
              isOpen: () => openedTabs.some((tab) => isTabOpen(tab.id)),
              removeFromMemory: () => {
                options.removeTabsFromMemory?.(
                  openedTabs.map((tab) => tab.id),
                );
              },
              source: () =>
                openedTabs.map((tab) => ({
                  name: tab.name,
                  method: tab.method,
                  protocol: tab.protocol,
                  protocolConfig: tab.protocolConfig,
                  url: tab.url,
                  queryParams: tab.queryParams,
                  pathParams: tab.pathParams,
                  headerParams: tab.headerParams,
                  auth: tab.auth,
                  body: tab.reqBody,
                  preRequestScript: tab.preRequestScript,
                  testScript: tab.testScript,
                  postRequestScript: tab.postRequestScript,
                  openApiOperation: tab.openApiOperation,
                })),
              serialize: () => {
                const fileRequests = openedTabs.map((tab) =>
                  createRequestPayload(tab),
                );
                const savedAt = new Date().toISOString();
                return JSON.stringify(
                  fileRequests.length === 1
                    ? {
                      version: parsed.version || "1.0",
                      savedAt,
                      name: openedTabs[0].name || "",
                      request: fileRequests[0],
                    }
                    : {
                      version: parsed.version || "1.0",
                      savedAt,
                      requests: fileRequests,
                    },
                  null,
                  2,
                );
              },
            });
          }
        }
      }
    } catch (err) {
      showAppAlert(
        t("files.alert.openRequest", { error: getErrorMessage(err) }),
      );
    }
  }

  async function openExternalRequestFile(
    addNewTab: (data: Partial<Tab>) => Tab | void,
    multiple = true,
  ) {
    try {
      const files = await pickExternalFiles(multiple);
      if (!files.length) return;
      const bundles = parseExternalFiles(files);
      const requests = bundles.flatMap((bundle) => bundle.requests);
      if (!requests.length) {
        throw new Error("Nenhuma requisição HTTP compatível foi encontrada nos arquivos selecionados.");
      }
      for (const { id: _id, folderId: _folderId, order: _order, ...request } of requests) {
        addNewTab(request);
      }
      reportImportWarnings(bundles, "request");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      showAppAlert(t("files.alert.importRequest", { error: message }));
    }
  }

  return { openRequestFile, openExternalRequestFile };
}
