import type {
  HttpMethod,
  HttpResponsePayload,
  ParamItem,
  AuthConfig,
} from "./http";

export type ProgressState = "idle" | "loading" | "success" | "error";

export interface Tab {
  id: string;
  name: string;
  method: HttpMethod;
  url: string;
  queryParams: ParamItem[];
  headerParams: ParamItem[];
  auth: AuthConfig;
  reqBody: string;
  response: HttpResponsePayload | null;
  loading: boolean;
  errorMsg: string | null;
  progress: number;
  progressState: ProgressState;
  savedRequestId?: string; // ID da requisição salva na Collection, se houver
}
