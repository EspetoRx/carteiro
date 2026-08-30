export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";

export interface KeyValueParam {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export interface HttpRequestPayload {
  url: string;
  method: HttpMethod;
  headers: Record<string, string>;
  body: string | null;
}

export interface HttpResponsePayload {
  status: number;
  status_text: string;
  elapsed_ms: number;
  headers: Record<string, string>;
  body: string;
}

export interface ParamItem {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
  show: boolean;
  isApiKey: boolean;
}

export type BodyType = "json" | "text" | "urlencoded";

export type AuthType = "none" | "bearer" | "basic" | "apiKey" | "oauth2";

export interface AuthConfig {
  type: AuthType;
  bearerToken?: string;
  basicUsername?: string;
  basicPassword?: string;
  apiKeyKey?: string;
  apiKeyValue?: string;
  apiKeyAddTo?: "header" | "query";
  oauth2Token?: string;
}
