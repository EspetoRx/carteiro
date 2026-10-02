import type { Workspace } from "../types/sidebar";
import { registerFileSession } from "./useFileSessions";

export function registerWorkspaceFileSession(
  workspace: Workspace,
  path: string,
  autoSave: boolean,
) {
  registerFileSession({
    id: `workspace:${workspace.id}`,
    path,
    kind: "workspace",
    autoSave,
    source: () => workspace,
    serialize: () => JSON.stringify(workspace, null, 2),
  });
}
