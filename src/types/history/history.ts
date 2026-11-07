import type { HttpMethod, KeyValueParam, AuthConfig, SavedRequestParam } from "../requests/http";
import type { ProtocolType } from "../requests/protocol";

export interface HistoryItem {
  id: string;
  method: HttpMethod;
  url: string;
  protocol?: ProtocolType;
  title?: string;
  flowName?: string;
  flowId?: string;
  timestamp: number;
  status?: number;
  duration?: number;

  reqBody?: string;
  queryParams?: KeyValueParam[];
  pathParams?: SavedRequestParam[];
  headerParams?: KeyValueParam[];
  auth?: AuthConfig;
}
