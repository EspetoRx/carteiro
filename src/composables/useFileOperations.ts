import { save, open } from "@tauri-apps/plugin-dialog";
import { writeTextFile, readTextFile } from "@tauri-apps/plugin-fs";
import type { Tab } from "../types/tab";
import type { Environment } from "../types/sidebar";

export function useFileOperations() {
  async function saveRequestToFile(tab: Tab) {
    const requestPayload = {
      version: "1.0",
      savedAt: new Date().toISOString(),
      request: {
        method: tab.method,
        url: tab.url,
        queryParams: tab.queryParams,
        headerParams: tab.headerParams,
        auth: tab.auth,
        body: tab.reqBody,
      },
    };

    const jsonData = JSON.stringify(requestPayload, null, 2);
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

    const defaultFileName = `${tab.method.toLowerCase()}_${parsedHost}.json`;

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
          const fileName =
            filePathStr
              .split(/[/\\]/)
              .pop()
              ?.replace(/\.json$/i, "") || "Requisição";

          addNewTab({
            name: fileName,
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
