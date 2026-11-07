import type { Environment } from "../../types/environments/environment";
import { useI18n } from "../../i18n";
import { showAppAlert } from "../app/useAppAlerts";
import { ask, save, writeTextFile } from "../../utils/files/fileSystem";
import { useRequestFileExport } from "./requests/useRequestFileExport";
import { useRequestFileImport } from "./requests/useRequestFileImport";
import { performFileOperation } from "./useFileSessions";
import {
  findCredentialValues,
  redactCredentialValues,
} from "../../utils/security/credentialProtection";

export function useFileOperations(options: {
  removeTabsFromMemory?: (tabIds: string[]) => void;
} = {}) {
  const { t } = useI18n();
  const { saveRequestToFile, saveMultipleRequestsToFile } = useRequestFileExport();
  const { openRequestFile, openExternalRequestFile } = useRequestFileImport(options);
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

    const defaultFileName = `${env.name.toLowerCase().replace(/\s+/g, "_")}.cenv`;

    try {
      const includeCredentials =
        !findCredentialValues(exportData).length ||
        (await ask(t("security.exportCredentialsPrompt")));
      const fileContent = JSON.stringify(
        includeCredentials
          ? exportData
          : redactCredentialValues(exportData),
        null,
        2,
      );

      const filePath = await save({
        defaultPath: defaultFileName,
        filters: [{ name: "Carteiro Environment", extensions: ["cenv"] }],
      });

      if (filePath) {
        await performFileOperation(filePath, "writing", () =>
          writeTextFile(filePath, fileContent),
        );
      }
    } catch (err: any) {
      showAppAlert(
        t("files.alert.environmentExport", {
          error: err?.message || String(err),
        }),
      );
    }
  }

  return {
    saveRequestToFile,
    saveMultipleRequestsToFile,
    openRequestFile,
    openExternalRequestFile,
    exportEnvironmentToFile,
  };
}
