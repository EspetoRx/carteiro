import type { useEnvironments } from "../../composables/environments/useEnvironments";
export type ResolveFlowVariables = ReturnType<typeof useEnvironments>["resolveVariables"];
