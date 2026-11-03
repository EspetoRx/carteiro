import type { Ref } from "vue";
import type {
  BodyDrafts,
  BodyType,
  HttpMethod,
  HttpResponsePayload,
  ParamItem,
  AuthConfig,
} from "./http";
import type { TestRunResult } from "./tests";
import type { OpenApiOperationContract } from "../workspaces/openapi";

export type RequestPanelProps = {
  method: HttpMethod;
  url: string;
  response: HttpResponsePayload | null;
  loading: boolean;
  testResult: TestRunResult | null;
  horizontalLayout: boolean;
  showLayoutToggle: boolean;
  /** Dicionário opcional de variáveis de ambiente passadas via prop */
  envVariables?: Record<string, string>;
  openApiOperation?: OpenApiOperationContract;
  openApiComponents?: unknown;
  openApiVersion?: string;
};
export type RequestPanelEmit = {
  (event: "cookie-manager"): void;
  (event: "toggle-panel-layout"): void;
  (event: "run-post-request-script"): void;
  (event: "update:openApiOperation", operation: OpenApiOperationContract): void;
};
export interface RequestModels {
  headerParams: Ref<ParamItem[]>;
  auth: Ref<AuthConfig>;
  reqBody: Ref<string>;
  bodyType: Ref<BodyType | undefined>;
  bodyDrafts: Ref<BodyDrafts | undefined>;
  queryParams: Ref<ParamItem[]>;
  pathParams: Ref<ParamItem[]>;
  preRequestScript: Ref<string>;
  testScript: Ref<string>;
  postRequestScript: Ref<string>;
}
