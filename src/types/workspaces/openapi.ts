export type OpenApiParameterLocation = "path" | "query" | "header" | "cookie";

export interface OpenApiParameterContract {
  name: string;
  in: OpenApiParameterLocation;
  required: boolean;
  description?: string;
  schema?: unknown;
  example?: unknown;
  content?: Record<string, { schema?: unknown; example?: unknown }>;
}

export interface OpenApiRequestBodyContract {
  required: boolean;
  description?: string;
  content: Record<string, { schema?: unknown; example?: unknown }>;
}

export interface OpenApiOperationContract {
  operationId: string;
  method: string;
  path: string;
  server?: string;
  tags: string[];
  summary?: string;
  description?: string;
  deprecated?: boolean;
  outdated?: boolean;
  parameters: OpenApiParameterContract[];
  requestBody?: OpenApiRequestBodyContract;
  responses: Record<string, unknown>;
  security?: Array<Record<string, string[]>>;
}

export interface OpenApiWorkspaceContract {
  title: string;
  version: string;
  description?: string;
  openApiVersion: string;
  servers: string[];
  sourceName: string;
  document: Record<string, unknown>;
}
