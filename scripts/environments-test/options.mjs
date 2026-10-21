import { chooseWorkspaceRoute } from "../workspaces-test/options.mjs";

export const countOptions = {
  "create-how-many-environments": 3,
  "import-how-many-environments": 2,
  "check-over-how-many-environments": 2,
  "export-how-many-environments": 1,
  "export-how-many-actuals-environments": 1,
  "delete-how-many-environments": 1,
  "delete-how-many-actual-environments": 1,
};

export function environmentOptions(values = {}) {
  const result = { ...countOptions, ...values };
  for (const [key, value] of Object.entries(result)) {
    if (!Object.hasOwn(countOptions, key) || !Number.isSafeInteger(value) || value < 0) {
      throw new Error(`--${key} must be a non-negative safe integer.`);
    }
  }
  if (BigInt(result["create-how-many-environments"]) + BigInt(result["import-how-many-environments"]) <=
      BigInt(result["delete-how-many-environments"]) + BigInt(result["delete-how-many-actual-environments"])) {
    throw new Error("create + import environments must be greater than the sum of both delete counts.");
  }
  return result;
}

export const chooseEnvironmentRoute = chooseWorkspaceRoute;
export function supportsEnvironmentShortcut(action, { desktop = false, platform = process.platform } = {}) {
  if (!desktop) return true;
  if (platform === "win32") return false;
  return !(platform === "linux" && ["next-environment", "previous-environment"].includes(action));
}

export const bindings = {
  "new-environment": "mod+alt+n",
  "add-variable": "mod+alt+v",
  "next-environment": "mod+alt+]",
  "previous-environment": "mod+alt+[",
  "import-environment": "mod+alt+shift+m",
  "export-active-environment": "mod+alt+e",
  "delete-active-environment": "mod+alt+Backspace",
};
export const environmentActions = [
  ...Object.keys(bindings), "export-environment-any", "delete-environment-any",
];
