import type {
  HttpMethod,
  HttpResponsePayload,
  ParamItem,
  AuthConfig,
} from "./http";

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
  savedRequestId?: string; // ID da requisição salva na Collection, se houver
}
