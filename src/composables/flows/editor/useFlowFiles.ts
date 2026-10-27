import type { Flow, FlowRun, FlowStep } from "../../../types/flows/flow";
import type { Workspace } from "../../../types/workspaces/workspace";
import { save, ask, message, writeTextFile, isBrowserPath } from "../../../utils/files/fileSystem";

export function useFlowFiles(options: { flow: Flow; workspace: Workspace; currentRun: FlowRun | null }) {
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
      const dataToSave = JSON.stringify(options.currentRun, null, 2);
      await writeTextFile(filePath, dataToSave);
    } catch (error) {
      console.error("Error saving results file:", error);
      await message(`Could not save flow results: ${error instanceof Error ? error.message : String(error)}`, { kind: "error" });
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
      const dataToSave = JSON.stringify(flowToExport, null, 2);
      await writeTextFile(finalPath, dataToSave);
    } catch (error) {
      console.error("Error exporting flow:", error);
      await message(`Could not export flow: ${error instanceof Error ? error.message : String(error)}`, { kind: "error" });
    }
  }

  return { handleSaveResultsCustom, handleExportFlowCustom };
}
