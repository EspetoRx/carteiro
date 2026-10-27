import type { GitFilePayload, GitWorkspaceIntegrationOptions, MarkdownFilePayload } from "../../../types/git/workspaceIntegration";

export function useGitEditorTabs(options: GitWorkspaceIntegrationOptions) {

  function openGitFile(payload: GitFilePayload) {
    const fileName = payload.path.split("/").pop() || payload.path;
    if (fileName.toLocaleLowerCase().endsWith(".md")) {
      openMarkdownFile({
        workspaceId: payload.workspaceId,
        rootPath: payload.rootPath,
        fileName,
        path: payload.path,
        contents: payload.content,
      });
      return;
    }

    const match = fileName.match(/^(.*)\.(creq|cflow|cenv)$/i);
    if (match) {
      const [, fileToken, extension] = match;
      const workspace = options.workspaces.value.find(
        (item) => item.id === payload.workspaceId,
      );
      if (!workspace) {
        console.error(
          `Cannot open ${payload.path}: its workspace is no longer available.`,
        );
        return;
      }
      const pathToken = (value: string) =>
        value.replace(/[^a-zA-Z0-9_-]/g, "_") || "item";
      options.activeWorkspaceId.value = workspace.id;

      if (extension.toLowerCase() === "creq") {
        const request = workspace.requests.find(
          (item) => pathToken(item.id) === fileToken,
        );
        if (!request) {
          console.error(
            `Cannot find the workspace request associated with ${payload.path}.`,
          );
          return;
        }
        options.onOpenSavedRequest(request);
        return;
      }
      if (extension.toLowerCase() === "cflow") {
        const flow = workspace.flows?.find(
          (item) => pathToken(item.id) === fileToken,
        );
        if (!flow) {
          console.error(
            `Cannot find the workspace flow associated with ${payload.path}.`,
          );
          return;
        }
        options.openFlow(flow.id);
        return;
      }
      const projectEnvironment = workspace.environments.find(
        (item) => pathToken(item.id) === fileToken,
      );
      if (!projectEnvironment) {
        console.error(
          `Cannot find the workspace environment associated with ${payload.path}.`,
        );
        return;
      }
      const environment = options.environments.value.find(
        (item) => item.id === projectEnvironment.id,
      );
      if (environment) Object.assign(environment, projectEnvironment);
      else options.environments.value.push(projectEnvironment);
      options.openEnvironmentVariables(projectEnvironment.id);
      return;
    }

    const existingTab = options.tabs.value.find(
      (tab) =>
        tab.gitFileEditor?.workspaceId === payload.workspaceId &&
        tab.gitFileEditor.path === payload.path,
    );
    const readOnly =
      fileName.toLocaleLowerCase() === "workspace.cwsk" ||
      [".carteiro-files.json", "carteiro-files.json"].includes(
        fileName.toLocaleLowerCase(),
      );
    if (existingTab?.gitFileEditor) {
      existingTab.gitFileEditor.rootPath = payload.rootPath;
      existingTab.gitFileEditor.readOnly = readOnly;
      if (existingTab.gitFileEditor.contents === undefined) {
        existingTab.gitFileEditor.contents = payload.content;
      }
      options.activeTabId.value = existingTab.id;
      return;
    }
    options.addNewTab({
      name: payload.path,
      method: "GET",
      protocol: "http",
      workspaceId: payload.workspaceId,
      gitFileEditor: {
        workspaceId: payload.workspaceId,
        rootPath: payload.rootPath,
        path: payload.path,
        contents: payload.content,
        readOnly,
      },
    });
  }

  function renameGitFile(payload: {
    workspaceId: string;
    oldPath: string;
    newPath: string;
  }) {
    for (const tab of options.tabs.value) {
      const file = tab.gitFileEditor;
      if (
        file?.workspaceId !== payload.workspaceId ||
        (file.path !== payload.oldPath &&
          !file.path.startsWith(`${payload.oldPath}/`))
      ) {
        continue;
      }
      file.path = `${payload.newPath}${file.path.slice(payload.oldPath.length)}`;
      tab.name = file.path;
    }
  }

  function openMarkdownFile(payload: MarkdownFilePayload) {
    const markdownEditor = { ...payload, path: payload.path || payload.fileName };
    const existingTab = options.tabs.value.find(
      (tab) =>
        tab.markdownEditor?.workspaceId === payload.workspaceId &&
        tab.markdownEditor.path === markdownEditor.path,
    );
    if (existingTab?.markdownEditor) {
      existingTab.markdownEditor.rootPath = payload.rootPath;
      options.activeTabId.value = existingTab.id;
      return;
    }
    options.addNewTab({
      name: payload.fileName,
      method: "GET",
      protocol: "http",
      workspaceId: payload.workspaceId,
      markdownEditor,
    });
  }

  return { openGitFile, renameGitFile, openMarkdownFile };
}
