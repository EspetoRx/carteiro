import type { Workspace } from "../types/sidebar";
import { registerFileSession } from "./useFileSessions";
import { serializeWorkspaceProject } from "../utils/workspaceProject";

export function registerWorkspaceFileSession(
  workspace: Workspace,
  path: string,
  autoSave: boolean,
  removeFromMemory?: () => boolean | void,
) {
  registerFileSession({
    id: `workspace:${workspace.id}`,
    path,
    kind: "workspace",
    autoSave,
    entityId: workspace.id,
    removeFromMemory,
    source: () => workspace,
    serialize: () =>
      workspace.projectPath
        ? serializeWorkspaceProject(workspace)[0].content
        : JSON.stringify(workspace, null, 2),
  });
}
