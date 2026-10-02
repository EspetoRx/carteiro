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
  set_cookies?: string[];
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

export type AuthType =
  | "none"
  | "bearer"
  | "basic"
  | "apiKey"
  | "oauth2"
  | "jwtBearer"
  | "digest"
  | "oauth1"
  | "hawk"
  | "awsSignature"
  | "ntlm"
  | "edgegrid";

export interface AuthConfig {
  type: AuthType;
  bearerToken?: string;
  basicUsername?: string;
  basicPassword?: string;
  apiKeyKey?: string;
  apiKeyValue?: string;
  apiKeyAddTo?: "header" | "query";
  oauth2Token?: string;
  jwtToken?: string;
  digestUsername?: string;
  digestPassword?: string;
  oauth1ConsumerKey?: string;
  oauth1ConsumerSecret?: string;
  oauth1Token?: string;
  oauth1TokenSecret?: string;
  oauth1SignatureMethod?: "HMAC-SHA1" | "HMAC-SHA256";
  hawkId?: string;
  hawkKey?: string;
  hawkAlgorithm?: "sha256" | "sha1";
  hawkExt?: string;
  awsAccessKeyId?: string;
  awsSecretAccessKey?: string;
  awsSessionToken?: string;
  awsRegion?: string;
  awsService?: string;
  ntlmUsername?: string;
  ntlmPassword?: string;
  ntlmDomain?: string;
  ntlmWorkstation?: string;
  edgegridClientToken?: string;
  edgegridClientSecret?: string;
  edgegridAccessToken?: string;
}
