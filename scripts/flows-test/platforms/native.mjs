import { createNativeMenuIO } from "../../workspaces-test/platforms/native.mjs";

export function createNativeFlowIO(runtime) {
  return createNativeMenuIO(runtime, "native.menu-flows", {
    "export-flow": "export-flow-menu",
    "delete-flow": "delete-flow-menu",
  });
}
