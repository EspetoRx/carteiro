import { useEnvironments } from "../../composables/environments/useEnvironments";
import type { Tab } from "../../types/app/tab";

export function createRequestPayload(
  tab: Tab,
  mode: "preserve" | "values" = "preserve",
) {
  const { resolveVariables } = useEnvironments();
  const shouldKeepVariables = mode === "preserve";

  return {
    name: tab.name || "",
    method: tab.method,
    protocol: tab.protocol,
    protocolConfig: tab.protocolConfig,
    url: shouldKeepVariables ? tab.url : resolveVariables(tab.url),
    queryParams: (tab.queryParams || []).map((param) => ({
      ...param,
      key: shouldKeepVariables ? param.key : resolveVariables(param.key),
      value: shouldKeepVariables
        ? param.value
        : resolveVariables(param.value),
    })),
    pathParams: (tab.pathParams || []).map((param) => ({ ...param })),
    headerParams: (tab.headerParams || []).map((param) => ({
      ...param,
      key: shouldKeepVariables ? param.key : resolveVariables(param.key),
      value: shouldKeepVariables
        ? param.value
        : resolveVariables(param.value),
    })),
    auth: shouldKeepVariables ? tab.auth : resolveVariables(tab.auth),
    body: shouldKeepVariables ? tab.reqBody : resolveVariables(tab.reqBody),
    preRequestScript: tab.preRequestScript || "",
    testScript: tab.testScript || "",
    postRequestScript: tab.postRequestScript || "",
    openApiOperation: tab.openApiOperation
      ? JSON.parse(JSON.stringify(tab.openApiOperation))
      : undefined,
  };
}
