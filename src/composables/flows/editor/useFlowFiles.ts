import type { Flow, FlowRun, FlowStep } from "../../../types/flows/flow";
import type { Workspace } from "../../../types/workspaces/workspace";
import { save, ask, writeTextFile, isBrowserPath } from "../../../utils/files/fileSystem";
import { useI18n } from "../../../i18n";
import { showAppAlert } from "../../app/useAppAlerts";
import {
  findCredentialValues,
  redactCredentialValues,
} from "../../../utils/security/credentialProtection";

export function useFlowFiles(options: { flow: Flow; workspace: Workspace; currentRun: FlowRun | null }) {
  const { t } = useI18n();

  async function prepareExportData<T>(data: T): Promise<T> {
    if (!findCredentialValues(data).length) return data;
    return (await ask(t("security.exportCredentialsPrompt")))
      ? data
      : redactCredentialValues(data);
  }

  async function handleSaveResultsCustom() {
    try {
      if (!options.currentRun || !options.currentRun.results) return;

      const filePath = await save({
        title: "Save Flow Results",
        defaultPath: `${options.flow.name || "flow-results"}-results.json`,
        filters: [
          {
            name: "JSON Files",
            extensions: ["json"],
          },
        ],
      });

      if (!filePath) return;
      const dataToSave = JSON.stringify(
        await prepareExportData(options.currentRun),
        null,
        2,
      );
      await writeTextFile(filePath, dataToSave);
    } catch (error) {
      console.error("Error saving results file:", error);
      showAppAlert(
        t("flow.alert.saveResults", {
          error: error instanceof Error ? error.message : String(error),
        }),
      );
    }
  }

  async function handleExportFlowCustom() {
    try {
      if (!options.flow) return;

      const replaceEnv = await ask(
        "Do you want to export replacing environment variables with their current values?",
        {
          title: "Export Flow (.cflw)",
          kind: "info",
        },
      );

      const flowToExport: Flow = JSON.parse(JSON.stringify(options.flow));
      const envVariables = options.workspace.environments || {};

      const replaceVariablesText = (text: string) => {
        if (!text) return text;
        let modified = text;
        for (const [key, val] of Object.entries(envVariables)) {
          const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, "g");
          if (replaceEnv) {
            modified = modified.replace(regex, String(val));
          } else {
            modified = modified.replace(regex, `{{${key}}}`);
          }
        }
        return modified;
      };

      if (flowToExport.steps) {
        flowToExport.steps = flowToExport.steps.map((step: FlowStep) => ({
          ...step,
          preRequestScript: replaceVariablesText(step.preRequestScript),
          testScript: replaceVariablesText(step.testScript),
          postRequestScript: replaceVariablesText(step.postRequestScript || ""),
        }));
      }

      const filePath = await save({
        title: "Export Flow",
        defaultPath: `${options.flow.name || "my-flow"}.cflw`,
        filters: [
          {
            name: "Carteiro Flow",
            extensions: ["cflw"],
          },
        ],
      });

      if (!filePath) return;

      const finalPath = !isBrowserPath(filePath) && !filePath.toLowerCase().endsWith(".cflw")
        ? `${filePath}.cflw`
        : filePath;
      const dataToSave = JSON.stringify(
        await prepareExportData(flowToExport),
        null,
        2,
      );
      await writeTextFile(finalPath, dataToSave);
    } catch (error) {
      console.error("Error exporting flow:", error);
      showAppAlert(
        t("flow.alert.exportCustom", {
          error: error instanceof Error ? error.message : String(error),
        }),
      );
    }
  }

  return { handleSaveResultsCustom, handleExportFlowCustom };
}
