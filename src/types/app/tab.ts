import type {
  HttpMethod,
  HttpResponsePayload,
  ParamItem,
  AuthConfig,
  BodyDrafts,
  BodyType,
} from "../requests/http";
import type { PostRequestScriptResult, TestRunResult } from "../requests/tests";
import type { ResponseExecution } from "../requests/execution";
import type {
  ProtocolRequestConfig,
  ProtocolType,
} from "../requests/protocol";
import type { OpenApiOperationContract } from "../workspaces/openapi";

export type ProgressState = "idle" | "loading" | "success" | "error";

export interface Tab {
  id: string;
  name: string;
  method: HttpMethod;
  url: string;
  protocol?: ProtocolType;
  queryParams: ParamItem[];
  pathParams?: ParamItem[];
  headerParams: ParamItem[];
  auth: AuthConfig;
  reqBody: string;
  bodyType?: BodyType;
  bodyDrafts?: BodyDrafts;
  response: HttpResponsePayload | null;
  execution?: ResponseExecution;
  previousExecution?: ResponseExecution;
  loading: boolean;
  errorMsg: string | null;
  progress: number;
  progressState: ProgressState;
  preRequestScript: string;
  testScript: string;
  postRequestScript: string;
  testResult: TestRunResult | null;
  postRequestResult: PostRequestScriptResult | null;
  workspaceId?: string; // Workspace ao qual a aba pertence, quando originada da collection
  savedRequestId?: string; // ID da requisição salva na Collection, se houver
  flowId?: string;
  environmentId?: string;
  isSettings?: boolean; // Aba de configurações gerais da aplicação
  documentation?: { pageId: string };
  protocolConfig?: ProtocolRequestConfig;
  openApiOperation?: OpenApiOperationContract;
  gitDiff?: {
    workspaceId: string;
    path: string;
    original: string;
    modified: string;
    sideBySide: boolean;
    historyCommit?: {
      parentHash: string | null;
      commitHash: string;
      shortCommitHash: string;
      subject: string;
      author: string;
      email: string;
      date: string;
    };
  };
  markdownEditor?: {
    workspaceId: string;
    rootPath: string;
    fileName: string;
    path: string;
    contents: string;
  };
  gitFileEditor?: {
    workspaceId: string;
    rootPath: string;
    path: string;
    contents: string;
    readOnly?: boolean;
  };
  gitHistory?: {
    workspaceId: string;
    rootPath: string;
  };
  gitFileHistory?: {
    workspaceId: string;
    rootPath: string;
    path: string;
  };
}
