import { randomInt } from "node:crypto";

export const countOptions = Object.freeze({
  "create-how-many-flows": 3,
  "import-how-many-flows": 1,
  "check-over-how-many-flows": 2,
  "export-how-many-flows": 1,
  "delete-how-many-flows": 1,
});

export function flowOptions(values = {}) {
  const result = { ...countOptions, ...values };
  for (const [key, value] of Object.entries(result)) {
    if (!Object.hasOwn(countOptions, key) || !Number.isSafeInteger(value) || value < 0) {
      throw new Error(`--${key} must be a non-negative safe integer.`);
    }
  }
  if (BigInt(result["create-how-many-flows"]) + BigInt(result["import-how-many-flows"]) <=
      BigInt(result["delete-how-many-flows"])) {
    throw new Error("create + import flows must be greater than delete-how-many-flows.");
  }
  if (result["check-over-how-many-flows"] > result["create-how-many-flows"] + result["import-how-many-flows"]) {
    throw new Error("check-over-how-many-flows cannot exceed the number of created and imported flows.");
  }
  if (result["export-how-many-flows"] > result["create-how-many-flows"] + result["import-how-many-flows"]) {
    throw new Error("export-how-many-flows cannot exceed the number of created and imported flows.");
  }
  return result;
}

export function chooseFlowRoute(hasNativeMenu, draw = randomInt, includeShortcut = true) {
  const routes = hasNativeMenu ? ["header", "native"] : ["header"];
  if (includeShortcut) routes.push("shortcut");
  return routes[draw(routes.length)];
}
