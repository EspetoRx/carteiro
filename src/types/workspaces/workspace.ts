import type {
  AuthConfig,
  BodyDrafts,
  BodyType,
  HttpMethod,
  SavedRequestParam,
} from "../requests/http";
import type { Flow } from "../flows/flow";
import type {
  ProtocolRequestConfig,
  ProtocolType,
} from "../requests/protocol";
import type { Environment } from "../environments/environment";
import type { OpenApiOperationContract, OpenApiWorkspaceContract } from "./openapi";

export interface SavedRequest {
  id: string;
  folderId: string | null;
  order?: number;
  name: string;
  method: HttpMethod;
  url: string;
  protocol?: ProtocolType;
  reqBody?: string;
  bodyType?: BodyType;
  bodyDrafts?: BodyDrafts;
  queryParams?: SavedRequestParam[];
  headerParams?: SavedRequestParam[];
  auth?: AuthConfig;
  preRequestScript?: string;
  testScript?: string;
  postRequestScript?: string;
  protocolConfig?: ProtocolRequestConfig;
  pathParams?: SavedRequestParam[];
  openApiOperation?: OpenApiOperationContract;
}

export interface Folder {
  id: string;
  name: string;
  order?: number;
  parentId?: string | null;
  openApiTag?: string;
}

export interface Workspace {
  id: string;
  name: string;
  projectPath?: string;
  projectPathSelected?: boolean;
  projectInitialized?: boolean;
  folders: Folder[];
  requests: SavedRequest[];
  environments: Environment[];
  activeEnvId?: string | null;
  flows?: Flow[];
  openApi?: OpenApiWorkspaceContract;
}
