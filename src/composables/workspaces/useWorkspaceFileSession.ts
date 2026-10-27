import type { Workspace } from "../../types/workspaces/workspace";
import { registerFileSession } from "../files/useFileSessions";
import { serializeWorkspaceProject } from "../../utils/workspaces/workspaceProject";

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
