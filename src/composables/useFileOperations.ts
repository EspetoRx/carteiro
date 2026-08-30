import { save, open } from "@tauri-apps/plugin-dialog";
import { writeTextFile, readTextFile } from "@tauri-apps/plugin-fs";
import type { Tab } from "../types/tab";
import type { Environment } from "../types/sidebar";
import { useEnvironments } from "./useEnvironments";

export function hasEnvironmentVariables(tab: Tab): boolean {
  const valuesToCheck = [
    tab.url,
    tab.reqBody,
    tab.name,
    ...tab.queryParams.map((p) => `${p.key ?? ""}${p.value ?? ""}`),
    ...tab.headerParams.map((p) => `${p.key ?? ""}${p.value ?? ""}`),
    JSON.stringify(tab.auth ?? {}),
  ];

  return valuesToCheck.some(
    (value) => typeof value === "string" && /{{\s*[^{}\n]+\s*}}/.test(value),
  );
}

export function useFileOperations() {
  async function saveRequestToFile(
    tab: Tab,
    mode: "preserve" | "values" = "preserve",
  ) {
    const { resolveVariables } = useEnvironments();
    const shouldKeepVariables = mode === "preserve";

    const requestPayload = {
      version: "1.0",
      savedAt: new Date().toISOString(),
      name: tab.name || "",
      request: {
        name: tab.name || "",
        method: tab.method,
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
      },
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

    const defaultFileName = `${fileBaseName}.json`;

    try {
      const filePath = await save({
        defaultPath: defaultFileName,
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (filePath) await writeTextFile(filePath, jsonData);
    } catch (err: any) {
      alert(`Erro ao salvar: ${err?.message || String(err)}`);
    }
  }

  async function openRequestFile(addNewTab: (data: Partial<Tab>) => void) {
    try {
      const selectedPath = await open({
        multiple: false,
        filters: [{ name: "JSON", extensions: ["json"] }],
      });

      if (selectedPath) {
        const filePathStr = selectedPath as string;
        const content = await readTextFile(filePathStr);
        const parsed = JSON.parse(content);

        if (parsed?.request) {
          const req = parsed.request;

          // Nome do arquivo como fallback para o caso de arquivos sem título salvo
          const fileNameFallback =
            filePathStr
              .split(/[/\\]/)
              .pop()
              ?.replace(/\.json$/i, "") || "Requisição";

          // Cadeia de fallback: salva no raiz -> salva no request -> nome do arquivo
          const tabName =
            parsed.name ||
            parsed.title ||
            req.name ||
            req.title ||
            fileNameFallback;

          addNewTab({
            name: tabName,
            method: req.method,
            url: req.url,
            queryParams: req.queryParams,
            headerParams: req.headerParams,
            auth: req.auth,
            reqBody: req.body,
          });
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
      })),
    };

    const jsonData = JSON.stringify(exportData, null, 2);
    const defaultFileName = `${env.name.toLowerCase().replace(/\s+/g, "_")}_env.json`;

    try {
      const filePath = await save({
        defaultPath: defaultFileName,
        filters: [{ name: "JSON", extensions: ["json"] }],
      });

      if (filePath) {
        await writeTextFile(filePath, jsonData);
      }
    } catch (err: any) {
      alert(`Erro ao exportar ambiente: ${err?.message || String(err)}`);
    }
  }

  return {
    saveRequestToFile,
    openRequestFile,
    exportEnvironmentToFile,
  };
}
