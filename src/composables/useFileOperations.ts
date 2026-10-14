/* src/composables/useFileOperations.ts */
import { save, open, writeTextFile, readTextFile, join, supportsDirectoryWriting } from "../utils/fileSystem";
import type { Tab } from "../types/tab";
import type { Environment } from "../types/sidebar";
import { useEnvironments } from "./useEnvironments";
import {
  askFileAutoSave,
  performFileOperation,
  registerFileSession,
  rejectIfFileAlreadyOpen,
} from "./useFileSessions";
import { isTabOpen } from "./useTabs";

export function useFileOperations(options: {
  removeTabsFromMemory?: (tabIds: string[]) => void;
} = {}) {
  let isSaveDialogOpen = false;

  function createRequestPayload(
    tab: Tab,
    mode: "preserve" | "values" = "preserve",
  ) {
    const { resolveVariables } = useEnvironments();
    const shouldKeepVariables = mode === "preserve";

    return {
      name: tab.name || "",
      method: tab.method,
      protocol: tab.protocol,
      protocolConfig: tab.protocolConfig,
      url: shouldKeepVariables ? tab.url : resolveVariables(tab.url),
      queryParams: (tab.queryParams || []).map((param) => ({
        ...param,
        key: shouldKeepVariables ? param.key : resolveVariables(param.key),
        value: shouldKeepVariables
          ? param.value
          : resolveVariables(param.value),
      })),
      headerParams: (tab.headerParams || []).map((param) => ({
        ...param,
        key: shouldKeepVariables ? param.key : resolveVariables(param.key),
        value: shouldKeepVariables
          ? param.value
          : resolveVariables(param.value),
      })),
      auth: shouldKeepVariables ? tab.auth : resolveVariables(tab.auth),
      body: shouldKeepVariables ? tab.reqBody : resolveVariables(tab.reqBody),
      preRequestScript: tab.preRequestScript || "",
      testScript: tab.testScript || "",
      postRequestScript: tab.postRequestScript || "",
    };
  }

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
    } catch (err: any) {
      alert(`Erro ao salvar: ${err?.message || String(err)}`);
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
    } catch (err: any) {
      alert(`Erro ao salvar requisições: ${err?.message || String(err)}`);
    } finally {
      isSaveDialogOpen = false;
    }
  }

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
              headerParams: req.headerParams,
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
                  headerParams: tab.headerParams,
                  auth: tab.auth,
                  body: tab.reqBody,
                  preRequestScript: tab.preRequestScript,
                  testScript: tab.testScript,
                  postRequestScript: tab.postRequestScript,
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
    } catch (err: any) {
      alert(`Erro ao abrir: ${err?.message || String(err)}`);
    }
  }

  async function exportEnvironmentToFile(env: Environment) {
    const exportData = {
      name: env.name,
      variables: (env.variables || []).map((v) => ({
        key: v.key,
        value: v.value,
        enabled: v.enabled,
        show: v.show !== false,
      })),
    };

    const jsonData = JSON.stringify(exportData, null, 2);
    const defaultFileName = `${env.name.toLowerCase().replace(/\s+/g, "_")}.cenv`;

    try {
      const filePath = await save({
        defaultPath: defaultFileName,
        filters: [{ name: "Carteiro Environment", extensions: ["cenv"] }],
      });

      if (filePath) {
        await performFileOperation(filePath, "writing", () =>
          writeTextFile(filePath, jsonData),
        );
      }
    } catch (err: any) {
      alert(`Erro ao exportar ambiente: ${err?.message || String(err)}`);
    }
  }

  return {
    saveRequestToFile,
    saveMultipleRequestsToFile,
    openRequestFile,
    exportEnvironmentToFile,
  };
}
