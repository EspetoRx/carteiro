import { randomInt } from "node:crypto";

export const countOptions = {
  "create-how-many-workspaces": 3,
  "import-how-many-workspaces": 1,
  "check-over-how-many-workspaces": 2,
  "export-how-many-workspaces": 1,
  "export-how-many-actuals-workspaces": 1,
  "delete-how-many-workspaces": 1,
  "delete-how-many-actual-workspaces": 1,
};

export function workspaceOptions(values = {}) {
  const result = { ...countOptions, ...values };
  for (const [key, value] of Object.entries(result)) {
    if (!Object.hasOwn(countOptions, key) || !Number.isSafeInteger(value) || value < 0) {
      throw new Error(`--${key} must be a non-negative safe integer.`);
    }
  }
  if (BigInt(result["create-how-many-workspaces"]) + BigInt(result["import-how-many-workspaces"]) <=
      BigInt(result["delete-how-many-workspaces"]) + BigInt(result["delete-how-many-actual-workspaces"])) {
    throw new Error("create + import workspaces must be greater than the sum of both delete counts.");
  }
  return result;
}

export function chooseWorkspaceRoute(hasNativeMenu, draw = randomInt, supportsShortcut = true) {
  const routes = hasNativeMenu
    ? ["header", "native", ...(supportsShortcut ? ["shortcut"] : [])]
    : ["header", ...(supportsShortcut ? ["shortcut"] : [])];
  return routes[draw(routes.length)];
}

export const workspaceActions = [
  "new-workspace", "clone-workspace-from-git", "import-workspace",
  "next-workspace", "previous-workspace", "export-workspace",
  "export-workspace-any", "delete-workspace", "delete-workspace-any",
];

export const bindings = {
  "new-workspace": "mod+shift+n",
  "clone-workspace-from-git": "mod+shift+g",
  "import-workspace": "mod+shift+i",
  "next-workspace": "mod+shift+]",
  "previous-workspace": "mod+shift+[",
  "export-workspace": "mod+shift+e",
  "delete-workspace": "mod+shift+d",
};
