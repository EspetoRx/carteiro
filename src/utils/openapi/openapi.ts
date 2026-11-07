import Ajv, { type AnySchema } from "ajv";
import Ajv2020 from "ajv/dist/2020.js";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import type { Tab } from "../../types/app/tab";
import type { ParamItem, SavedRequestParam } from "../../types/requests/http";
import type {
  Folder,
  SavedRequest,
  Workspace,
} from "../../types/workspaces/workspace";
import type {
  OpenApiOperationContract,
  OpenApiParameterContract,
  OpenApiRequestBodyContract,
  OpenApiWorkspaceContract,
} from "../../types/workspaces/openapi";

type JsonRecord = Record<string, unknown>;

const HTTP_METHODS = [
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "options",
  "head",
  "trace",
] as const;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function pointerValue(document: JsonRecord, pointer: string): unknown {
  if (!pointer.startsWith("#/")) {
    throw new Error(`OpenAPI reference is not local: ${pointer}`);
  }
  return pointer
    .slice(2)
    .split("/")
    .map((part) => part.replace(/~1/g, "/").replace(/~0/g, "~"))
    .reduce<unknown>((current, key) => {
      if (!isRecord(current) && !Array.isArray(current)) return undefined;
      return (current as JsonRecord)[key];
    }, document);
}

function resolveReference(document: JsonRecord, value: unknown): JsonRecord {
  if (!isRecord(value)) return {};
  const reference = value.$ref;
  if (typeof reference !== "string") return value;
  const target = pointerValue(document, reference);
  if (!isRecord(target)) {
    throw new Error(
      `OpenAPI reference does not resolve to an object: ${reference}`,
    );
  }
  return { ...resolveReference(document, target), ...value, $ref: undefined };
}

function parameterExample(
  parameter: OpenApiParameterContract,
  document: JsonRecord,
) {
  const mediaType = parameter.content
    ? preferredMediaType(parameter.content)
    : undefined;
  const media = mediaType ? parameter.content?.[mediaType] : undefined;
  const rawSchema = parameter.schema ?? media?.schema;
  let schema = isRecord(rawSchema) ? rawSchema : {};
  if (typeof schema.$ref === "string") {
    const referenced = pointerValue(document, schema.$ref);
    if (isRecord(referenced)) schema = referenced;
  }
  const example =
    parameter.example ?? media?.example ?? schema.example ?? schema.default;
  if (example !== undefined) return exampleString(example);
  const options = Array.isArray(schema.enum) ? schema.enum : [];
  return options.length ? exampleString(options[0]) : "";
}

function exampleString(value: unknown): string {
  if (typeof value === "string") return value;
  if (value === undefined || value === null) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function isSensitiveName(name: string) {
  return /(?:password|passwd|secret|token|api[_-]?key|access[_-]?key|private[_-]?key|authorization|cookie|credential)/i.test(
    name,
  );
}

function makeParam(
  parameter: OpenApiParameterContract,
  document: JsonRecord,
): SavedRequestParam {
  return {
    key: parameter.name,
    value: isSensitiveName(parameter.name)
      ? ""
      : parameterExample(parameter, document),
    enabled: true,
    show: !isSensitiveName(parameter.name),
    isApiKey: false,
  };
}

export function resolveOpenApiPathParameters(
  url: string,
  parameters: readonly ParamItem[] = [],
  resolveVariable: (value: string) => string = (value) => value,
) {
  const values = new Map(
    parameters.map((parameter) => [parameter.key, parameter]),
  );
  return url.replace(/\{([^{}]+)\}/g, (token, name: string, offset, source) => {
    if (source[offset - 1] === "{" || source[offset + token.length] === "}") {
      return token;
    }
    const parameter = values.get(name);
    if (!parameter?.enabled || parameter.value === "") {
      throw new Error(`Required path parameter "${name}" has no value.`);
    }
    return encodeURIComponent(resolveVariable(parameter.value));
  });
}

function serverUrl(serverValue: unknown) {
  if (!isRecord(serverValue)) return "";
  const server = text(serverValue.url);
  const variables = isRecord(serverValue.variables)
    ? serverValue.variables
    : {};
  return server.replace(/\{([^{}]+)\}/g, (match, name: string) => {
    const variable = variables[name];
    return isRecord(variable) && typeof variable.default === "string"
      ? variable.default
      : match;
  });
}

function joinServerAndPath(server: string, path: string) {
  if (!server) return path;
  return `${server.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

function schemaExample(
  schema: unknown,
  document: JsonRecord,
  depth = 0,
  references = new Set<string>(),
): unknown {
  if (depth > 6 || !isRecord(schema)) return null;
  if (typeof schema.$ref === "string") {
    if (references.has(schema.$ref)) return null;
    const referenced = pointerValue(document, schema.$ref);
    if (!isRecord(referenced)) return null;
    const nextReferences = new Set(references);
    nextReferences.add(schema.$ref);
    return schemaExample(referenced, document, depth + 1, nextReferences);
  }
  if ("example" in schema) return schema.example;
  if ("default" in schema) return schema.default;
  if (Array.isArray(schema.enum) && schema.enum.length) return schema.enum[0];
  if (isRecord(schema.properties)) {
    const required = Array.isArray(schema.required)
      ? new Set(
          schema.required.filter(
            (item): item is string => typeof item === "string",
          ),
        )
      : null;
    return Object.fromEntries(
      Object.entries(schema.properties)
        .filter(([key]) => !required || required.has(key))
        .map(([key, child]) => [
          key,
          schemaExample(child, document, depth + 1, references),
        ]),
    );
  }
  switch (schema.type) {
    case "array":
      return [schemaExample(schema.items, document, depth + 1, references)];
    case "integer":
    case "number":
      return 0;
    case "boolean":
      return false;
    case "string":
      return schema.format === "date" ? "2026-01-01" : "";
    default:
      return null;
  }
}

function operationParameters(
  document: JsonRecord,
  pathParameters: unknown,
  operationParametersValue: unknown,
): OpenApiParameterContract[] {
  const merged = new Map<string, JsonRecord>();
  for (const candidate of [
    ...(Array.isArray(pathParameters) ? pathParameters : []),
    ...(Array.isArray(operationParametersValue)
      ? operationParametersValue
      : []),
  ]) {
    const parameter = resolveReference(document, candidate);
    if (typeof parameter.name !== "string" || typeof parameter.in !== "string")
      continue;
    const contract = {
      ...parameter,
      required: parameter.in === "path" || parameter.required === true,
    } as JsonRecord;
    merged.set(
      `${parameter.in}:${parameter.in === "header" ? parameter.name.toLowerCase() : parameter.name}`,
      contract,
    );
  }
  return [...merged.values()].map((parameter) => ({
    name: text(parameter.name),
    in: parameter.in as OpenApiParameterContract["in"],
    required: parameter.required === true,
    description: text(parameter.description) || undefined,
    schema: parameter.schema,
    example: parameter.example,
    content: isRecord(parameter.content)
      ? Object.fromEntries(
          Object.entries(parameter.content).map(([mediaType, value]) => {
            const media = isRecord(value) ? value : {};
            return [
              mediaType,
              { schema: media.schema, example: media.example },
            ];
          }),
        )
      : undefined,
  }));
}

function requestBodyContract(
  document: JsonRecord,
  requestBodyValue: unknown,
): OpenApiRequestBodyContract | undefined {
  if (requestBodyValue === undefined) return undefined;
  const requestBody = resolveReference(document, requestBodyValue);
  const content = isRecord(requestBody.content) ? requestBody.content : {};
  const normalizedContent = Object.fromEntries(
    Object.entries(content).map(([mediaType, value]) => {
      const media = isRecord(value) ? value : {};
      const examples = isRecord(media.examples) ? media.examples : {};
      const firstExample = Object.values(examples).find(isRecord);
      return [
        mediaType,
        {
          schema: media.schema,
          example:
            media.example ??
            (isRecord(firstExample) ? firstExample.value : undefined),
        },
      ];
    }),
  );
  return {
    required: requestBody.required === true,
    description: text(requestBody.description) || undefined,
    content: normalizedContent,
  };
}

function preferredMediaType(content: OpenApiRequestBodyContract["content"]) {
  const types = Object.keys(content);
  return (
    types.find((type) => type === "application/json") ??
    types.find((type) => type.endsWith("+json")) ??
    types[0]
  );
}

function requestBodyExample(
  body: OpenApiRequestBodyContract | undefined,
  document: JsonRecord,
) {
  if (!body)
    return { reqBody: "", bodyType: undefined as "json" | "text" | undefined };
  const mediaType = preferredMediaType(body.content);
  if (!mediaType)
    return { reqBody: "", bodyType: undefined as "json" | "text" | undefined };
  const media = body.content[mediaType];
  const rawExample = media.example ?? schemaExample(media.schema, document);
  const isJson = mediaType.includes("json");
  return {
    reqBody: isSensitiveName(
      text(media.schema && isRecord(media.schema) ? media.schema.title : ""),
    )
      ? ""
      : isJson && rawExample !== null
        ? JSON.stringify(rawExample, null, 2)
        : exampleString(rawExample),
    bodyType: isJson ? ("json" as const) : ("text" as const),
  };
}

function authFromSecurity(document: JsonRecord, security: unknown) {
  const requirements = Array.isArray(security) ? security : [];
  const components = isRecord(document.components) ? document.components : {};
  const schemes = isRecord(components.securitySchemes)
    ? components.securitySchemes
    : {};
  for (const requirement of requirements) {
    if (!isRecord(requirement)) continue;
    for (const [name] of Object.entries(requirement)) {
      const scheme = isRecord(schemes[name])
        ? (schemes[name] as JsonRecord)
        : {};
      if (scheme.type === "http" && scheme.scheme === "bearer") {
        return { type: "bearer" as const, bearerToken: "" };
      }
      if (scheme.type === "http" && scheme.scheme === "basic") {
        return { type: "basic" as const, basicUsername: "", basicPassword: "" };
      }
      if (scheme.type === "apiKey" && typeof scheme.name === "string") {
        if (scheme.in === "header" || scheme.in === "query") {
          return {
            type: "apiKey" as const,
            apiKeyKey: scheme.name,
            apiKeyValue: "",
            apiKeyAddTo: scheme.in as "header" | "query",
          };
        }
      }
    }
  }
  return { type: "none" as const };
}

function operationContract(
  document: JsonRecord,
  method: string,
  path: string,
  pathItem: JsonRecord,
  operation: JsonRecord,
): OpenApiOperationContract {
  const operationId =
    text(operation.operationId) || `${method.toUpperCase()} ${path}`;
  const rawResponses = isRecord(operation.responses) ? operation.responses : {};
  const responses = Object.fromEntries(
    Object.entries(rawResponses).map(([status, value]) => [
      status,
      resolveReference(document, value),
    ]),
  );
  const requestBody = requestBodyContract(document, operation.requestBody);
  const operationServers = Array.isArray(operation.servers)
    ? operation.servers
    : Array.isArray(pathItem.servers)
      ? pathItem.servers
      : Array.isArray(document.servers)
        ? document.servers
        : [];
  return {
    operationId,
    method: method.toUpperCase(),
    path,
    server: operationServers.length
      ? serverUrl(operationServers[0])
      : undefined,
    tags: Array.isArray(operation.tags)
      ? operation.tags.filter((tag): tag is string => typeof tag === "string")
      : [],
    summary: text(operation.summary) || undefined,
    description: text(operation.description) || undefined,
    deprecated: operation.deprecated === true,
    parameters: operationParameters(
      document,
      pathItem.parameters,
      operation.parameters,
    ),
    requestBody,
    responses: clone(responses),
    security: clone(
      (operation.security ?? document.security ?? []) as Array<
        Record<string, string[]>
      >,
    ),
  };
}

function operationRequest(
  document: JsonRecord,
  contract: OpenApiOperationContract,
  baseUrl: string,
  folderId: string | null,
  order: number,
): SavedRequest {
  const pathParams = contract.parameters.filter(
    (parameter) => parameter.in === "path",
  );
  const url = joinServerAndPath(baseUrl, contract.path);
  const queryParams = contract.parameters
    .filter((parameter) => parameter.in === "query")
    .map((parameter) => makeParam(parameter, document));
  const headerParams = contract.parameters
    .filter((parameter) => parameter.in === "header")
    .map((parameter) => makeParam(parameter, document));
  const body = requestBodyExample(contract.requestBody, document);
  const security = contract.security ?? [];
  const auth = authFromSecurity(document, security);
  const contentType = contract.requestBody
    ? preferredMediaType(contract.requestBody.content)
    : undefined;
  if (
    contentType &&
    !headerParams.some(
      (parameter) => parameter.key.toLowerCase() === "content-type",
    )
  ) {
    headerParams.push({
      key: "Content-Type",
      value: contentType,
      enabled: true,
      show: true,
    });
  }
  const name = contract.summary || contract.operationId;
  return {
    id: `openapi-request-${crypto.randomUUID()}`,
    folderId,
    order,
    name,
    method: contract.method,
    url,
    protocol: "http",
    reqBody: body.reqBody,
    bodyType: body.bodyType,
    queryParams,
    pathParams: pathParams.map((parameter) => makeParam(parameter, document)),
    headerParams,
    auth,
    preRequestScript: "",
    testScript: "",
    postRequestScript: "",
    openApiOperation: contract,
  };
}

export function parseOpenApiDocument(content: string): JsonRecord {
  let document: unknown;
  try {
    document = JSON.parse(content);
  } catch {
    document = parseYaml(content);
  }
  if (!isRecord(document))
    throw new Error("The OpenAPI document must be an object.");
  if (!/^3\.(?:0|1)\.\d+(?:[-+].*)?$/.test(text(document.openapi))) {
    throw new Error("Only OpenAPI 3.0 and 3.1 documents are supported.");
  }
  if (!isRecord(document.info) || !isRecord(document.paths)) {
    throw new Error(
      "The OpenAPI document must contain info and paths objects.",
    );
  }
  return document;
}

export function openApiDocumentToWorkspace(
  document: JsonRecord,
  sourceName: string,
): Workspace {
  const info = document.info as JsonRecord;
  const title =
    text(info.title, sourceName.replace(/\.[^.]+$/, "")) || "OpenAPI";
  const serverEntries = Array.isArray(document.servers) ? document.servers : [];
  const baseUrl = serverEntries.length ? serverUrl(serverEntries[0]) : "";
  const folders: Folder[] = [];
  const folderIds = new Map<string, string>();
  const requests: SavedRequest[] = [];
  const paths = document.paths as JsonRecord;

  for (const [path, pathValue] of Object.entries(paths)) {
    const pathItem = resolveReference(document, pathValue);
    for (const method of HTTP_METHODS) {
      const operationValue = pathItem[method];
      if (!isRecord(operationValue)) continue;
      const operation = resolveReference(document, operationValue);
      const contract = operationContract(
        document,
        method,
        path,
        pathItem,
        operation,
      );
      const tag = contract.tags[0] || "General";
      if (!folderIds.has(tag)) {
        const id = `openapi-folder-${crypto.randomUUID()}`;
        folderIds.set(tag, id);
        folders.push({ id, name: tag, parentId: null, openApiTag: tag });
      }
      requests.push(
        operationRequest(
          document,
          contract,
          contract.server ?? baseUrl,
          folderIds.get(tag)!,
          requests.length,
        ),
      );
    }
  }
  if (!requests.length)
    throw new Error(
      "No supported HTTP operations were found in the OpenAPI document.",
    );

  const contract: OpenApiWorkspaceContract = {
    title,
    version: text(info.version, "1.0.0"),
    description: text(info.description) || undefined,
    openApiVersion: text(document.openapi),
    servers: serverEntries.map(serverUrl).filter(Boolean),
    sourceName,
    document: clone(document),
  };
  return {
    id: `ws-${crypto.randomUUID()}`,
    name: title,
    folders,
    requests,
    environments: [],
    activeEnvId: null,
    flows: [],
    openApi: contract,
  };
}

function mergeParamValues(
  incoming: SavedRequestParam[] | undefined,
  previous: SavedRequestParam[] | undefined,
) {
  const next = (incoming ?? []).map((parameter) => {
    const old = previous?.find(
      (candidate) =>
        candidate.key.toLowerCase() === parameter.key.toLowerCase(),
    );
    return old
      ? { ...parameter, value: old.value, enabled: old.enabled }
      : parameter;
  });
  for (const old of previous ?? []) {
    if (
      !next.some(
        (parameter) => parameter.key.toLowerCase() === old.key.toLowerCase(),
      )
    ) {
      next.push({ ...old });
    }
  }
  return next;
}

export function updateWorkspaceFromOpenApi(
  target: Workspace,
  incoming: Workspace,
) {
  const previousByOperation = new Map(
    target.requests
      .filter((request) => request.openApiOperation)
      .map((request) => [request.openApiOperation!.operationId, request]),
  );
  const updatedRequests = incoming.requests.map((request) => {
    const previous = previousByOperation.get(
      request.openApiOperation!.operationId,
    );
    if (!previous) return request;
    previousByOperation.delete(request.openApiOperation!.operationId);
    return {
      ...request,
      id: previous.id,
      reqBody: previous.reqBody || request.reqBody,
      bodyType: previous.reqBody ? previous.bodyType : request.bodyType,
      bodyDrafts: previous.reqBody ? previous.bodyDrafts : request.bodyDrafts,
      pathParams: mergeParamValues(request.pathParams, previous.pathParams),
      queryParams: mergeParamValues(request.queryParams, previous.queryParams),
      headerParams: mergeParamValues(
        request.headerParams,
        previous.headerParams,
      ),
      auth:
        previous.auth?.type === request.auth?.type
          ? previous.auth
          : request.auth,
      preRequestScript: previous.preRequestScript ?? "",
      testScript: previous.testScript ?? "",
      postRequestScript: previous.postRequestScript ?? "",
    };
  });
  const updatedIds = new Set(updatedRequests.map((request) => request.id));
  const staleRequests = target.requests
    .filter(
      (request) => request.openApiOperation && !updatedIds.has(request.id),
    )
    .map((request) => ({
      ...request,
      openApiOperation: { ...request.openApiOperation!, outdated: true },
    }));
  const importedIds = new Set(updatedRequests.map((request) => request.id));
  const customRequests = target.requests.filter(
    (request) => !request.openApiOperation && !importedIds.has(request.id),
  );
  const retainedFolderIds = new Set(
    staleRequests.map((request) => request.folderId),
  );
  target.folders = [
    ...target.folders.filter(
      (folder) => !folder.openApiTag || retainedFolderIds.has(folder.id),
    ),
    ...incoming.folders,
  ];
  target.requests = [...updatedRequests, ...staleRequests, ...customRequests];
  target.name = incoming.name;
  target.openApi = incoming.openApi;
  return updatedRequests;
}

function openApiPathForRequest(request: SavedRequest) {
  if (request.openApiOperation) return request.openApiOperation.path;
  try {
    return new URL(request.url).pathname || "/";
  } catch {
    return request.url.startsWith("/") ? request.url : `/${request.url}`;
  }
}

function schemaFromExample(value: unknown): JsonRecord {
  if (value === null) return {};
  if (Array.isArray(value)) {
    return {
      type: "array",
      items: value.length ? schemaFromExample(value[0]) : {},
    };
  }
  if (isRecord(value)) {
    return {
      type: "object",
      properties: Object.fromEntries(
        Object.entries(value).map(([key, child]) => [
          key,
          schemaFromExample(child),
        ]),
      ),
      required: Object.keys(value),
    };
  }
  if (typeof value === "number") {
    return { type: Number.isInteger(value) ? "integer" : "number" };
  }
  return { type: typeof value };
}

function generatedOperation(request: SavedRequest, workspace: Workspace) {
  if (request.openApiOperation) {
    return [
      request.openApiOperation.path,
      request.method.toLowerCase(),
      {
        operationId: request.openApiOperation.operationId,
        summary: request.openApiOperation.summary || request.name,
        description: request.openApiOperation.description,
        deprecated: request.openApiOperation.deprecated || undefined,
        tags: request.openApiOperation.tags.length
          ? request.openApiOperation.tags
          : [
              workspace.folders.find((folder) => folder.id === request.folderId)
                ?.name || "General",
            ],
        parameters: request.openApiOperation.parameters,
        requestBody: request.openApiOperation.requestBody,
        responses: request.openApiOperation.responses,
        security: request.openApiOperation.security,
      },
    ] as const;
  }
  const parameters = [
    ...(request.pathParams ?? []).map((item) => ({
      name: item.key,
      in: "path",
      required: true,
      schema: { type: "string" },
    })),
    ...(request.queryParams ?? []).map((item) => ({
      name: item.key,
      in: "query",
      required: false,
      schema: { type: "string" },
    })),
    ...(request.headerParams ?? [])
      .filter((item) => item.key.toLowerCase() !== "content-type")
      .map((item) => ({
        name: item.key,
        in: "header",
        required: false,
        schema: { type: "string" },
      })),
  ];
  let requestExample: unknown = request.reqBody;
  let hasJsonRequestExample = false;
  if (request.bodyType === "json" || !request.bodyType) {
    try {
      requestExample = JSON.parse(request.reqBody || "");
      hasJsonRequestExample = true;
    } catch {
      hasJsonRequestExample = false;
    }
  }
  const contentType =
    request.bodyType === "multipart"
      ? "multipart/form-data"
      : request.bodyType === "urlencoded"
        ? "application/x-www-form-urlencoded"
        : request.bodyType === "json" || hasJsonRequestExample
          ? "application/json"
          : "text/plain";
  return [
    openApiPathForRequest(request),
    request.method.toLowerCase(),
    {
      operationId: request.id,
      summary: request.name,
      tags: [
        workspace.folders.find((folder) => folder.id === request.folderId)
          ?.name || "General",
      ],
      parameters,
      ...(request.reqBody
        ? {
            requestBody: {
              required: false,
              content: {
                [contentType]: {
                  schema:
                    contentType === "multipart/form-data"
                      ? {
                          type: "object",
                          additionalProperties: { type: "string" },
                        }
                      : hasJsonRequestExample
                        ? schemaFromExample(requestExample)
                        : { type: "string" },
                  ...(contentType === "multipart/form-data"
                    ? {}
                    : { example: requestExample }),
                },
              },
            },
          }
        : {}),
      responses: { "200": { description: "Successful response" } },
    },
  ] as const;
}

export function workspaceToOpenApiDocument(workspace: Workspace): JsonRecord {
  if (workspace.openApi?.document) return clone(workspace.openApi.document);

  const servers = [
    ...new Set(
      workspace.requests.flatMap((request) => {
        try {
          return [new URL(request.url).origin];
        } catch {
          return [];
        }
      }),
    ),
  ];
  const paths: JsonRecord = {};
  for (const request of workspace.requests) {
    const [path, method, operation] = generatedOperation(request, workspace);
    const pathItem = isRecord(paths[path]) ? (paths[path] as JsonRecord) : {};
    if (pathItem[method]) {
      throw new Error(
        `Cannot export duplicate ${method.toUpperCase()} ${path} operations in one OpenAPI document.`,
      );
    }
    pathItem[method] = operation;
    paths[path] = pathItem;
  }
  return {
    openapi: "3.0.3",
    info: { title: workspace.name, version: "1.0.0" },
    ...(servers.length ? { servers: servers.map((url) => ({ url })) } : {}),
    paths,
  };
}

export function serializeOpenApiDocument(
  document: JsonRecord,
  format: "json" | "yaml",
) {
  return format === "yaml"
    ? stringifyYaml(document)
    : JSON.stringify(document, null, 2);
}

export function updateOpenApiOperationDocumentation(
  workspace: Workspace,
  operation: OpenApiOperationContract,
) {
  const contract = workspace.openApi;
  if (!contract) throw new Error("This workspace has no OpenAPI contract.");

  const document = clone(contract.document) as JsonRecord;
  const paths = isRecord(document.paths) ? document.paths : undefined;
  const pathItem =
    paths && isRecord(paths[operation.path])
      ? (paths[operation.path] as JsonRecord)
      : undefined;
  const rawOperation = pathItem?.[operation.method.toLowerCase()];
  if (!isRecord(rawOperation)) {
    throw new Error(
      "This OpenAPI operation cannot be edited in its source document.",
    );
  }

  for (const field of ["summary", "description"] as const) {
    const value = operation[field]?.trim();
    if (value) rawOperation[field] = value;
    else delete rawOperation[field];
  }

  const format = /\.ya?ml$/i.test(contract.sourceName) ? "yaml" : "json";
  const serialized = serializeOpenApiDocument(document, format);
  const verified = parseOpenApiDocument(serialized);
  const verifiedPath = (verified.paths as JsonRecord)[operation.path];
  const verifiedOperation = isRecord(verifiedPath)
    ? verifiedPath[operation.method.toLowerCase()]
    : undefined;
  if (
    !isRecord(verifiedOperation) ||
    verifiedOperation.summary !== (operation.summary?.trim() || undefined) ||
    verifiedOperation.description !==
      (operation.description?.trim() || undefined)
  ) {
    throw new Error(
      "The edited OpenAPI documentation did not survive format validation.",
    );
  }

  contract.document = verified;
}

export function sanitizeOpenApiDocument(document: JsonRecord): JsonRecord {
  function sanitize(value: unknown, sensitiveContext = false): unknown {
    if (Array.isArray(value)) {
      return value.map((item) => sanitize(item, sensitiveContext));
    }
    if (!isRecord(value)) return value;
    const namedSecret =
      sensitiveContext ||
      isSensitiveName(text(value.name)) ||
      isSensitiveName(text(value.key));
    const result: JsonRecord = {};
    for (const [key, child] of Object.entries(value)) {
      if (
        namedSecret &&
        ["default", "example", "value"].includes(key) &&
        (child === null || typeof child !== "object")
      ) {
        result[key] = "";
      } else if (isSensitiveName(key) && typeof child === "string") {
        result[key] = "";
      } else {
        result[key] = sanitize(child, namedSecret || isSensitiveName(key));
      }
    }
    return result;
  }
  return sanitize(document) as JsonRecord;
}

function rewriteSchemaReferences(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(rewriteSchemaReferences);
  if (!isRecord(value)) return value;
  const schema = { ...value };
  if (schema.$ref !== undefined) {
    if (typeof schema.$ref !== "string") {
      throw new Error(
        `Unsupported JSON Schema reference: ${String(schema.$ref)}`,
      );
    }
    if (schema.$ref.startsWith("#/components/schemas/")) {
      const pointer = schema.$ref.slice("#/components/schemas/".length);
      const [encodedName, ...encodedTail] = pointer.split("/");
      const name = encodedName.replace(/~1/g, "/").replace(/~0/g, "~");
      const tail = encodedTail
        .map((part) => part.replace(/~1/g, "/").replace(/~0/g, "~"))
        .map((part) => part.replace(/~/g, "~0").replace(/\//g, "~1"));
      const baseId = `https://carteiro.invalid/openapi/${encodeURIComponent(name)}`;
      schema.$ref = `${baseId}${tail.length ? `#/${tail.join("/")}` : ""}`;
    } else if (!schema.$ref.startsWith("#/")) {
      throw new Error(
        `Unsupported JSON Schema reference: ${String(schema.$ref)}`,
      );
    }
  }
  if (schema.nullable === true && schema.type !== undefined) {
    const type = schema.type;
    delete schema.nullable;
    delete schema.type;
    schema.anyOf = [{ ...schema, type }, { type: "null" }];
  }
  for (const [key, child] of Object.entries(schema)) {
    schema[key] = rewriteSchemaReferences(child);
  }
  return schema;
}

function fallbackSchemaErrors(
  schema: unknown,
  value: unknown,
  label: string,
  components: unknown,
  seenRefs = new Set<string>(),
): string[] {
  if (!isRecord(schema)) return [];
  if (schema.nullable === true && value === null) return [];

  const ref = schema.$ref;
  if (typeof ref === "string" && ref.startsWith("#/components/")) {
    if (seenRefs.has(ref)) return [];
    const target = ref
      .slice("#/components/".length)
      .split("/")
      .map((part) => part.replace(/~1/g, "/").replace(/~0/g, "~"))
      .reduce<unknown>(
        (current, part) => (isRecord(current) ? current[part] : undefined),
        components,
      );
    if (target === undefined) return [];
    const nextRefs = new Set(seenRefs);
    nextRefs.add(ref);
    return fallbackSchemaErrors(target, value, label, components, nextRefs);
  }

  const errors: string[] = [];
  const types = Array.isArray(schema.type) ? schema.type : [schema.type];
  if (schema.type !== undefined) {
    const matchesType = types.some((type) => {
      if (type === "null") return value === null;
      if (type === "object") return isRecord(value);
      if (type === "array") return Array.isArray(value);
      if (type === "integer")
        return typeof value === "number" && Number.isInteger(value);
      if (type === "number")
        return typeof value === "number" && Number.isFinite(value);
      return typeof value === type;
    });
    if (!matchesType) return [`${label}: must be ${types.join(" or ")}`];
  }

  if (typeof value === "number") {
    if (
      typeof schema.minimum === "number" &&
      (schema.exclusiveMinimum === true
        ? value <= schema.minimum
        : value < schema.minimum)
    ) {
      errors.push(
        `${label}: must be ${schema.exclusiveMinimum === true ? ">" : ">="} ${schema.minimum}`,
      );
    }
    if (
      typeof schema.maximum === "number" &&
      (schema.exclusiveMaximum === true
        ? value >= schema.maximum
        : value > schema.maximum)
    ) {
      errors.push(
        `${label}: must be ${schema.exclusiveMaximum === true ? "<" : "<="} ${schema.maximum}`,
      );
    }
    if (
      typeof schema.exclusiveMinimum === "number" &&
      value <= schema.exclusiveMinimum
    ) {
      errors.push(`${label}: must be > ${schema.exclusiveMinimum}`);
    }
    if (
      typeof schema.exclusiveMaximum === "number" &&
      value >= schema.exclusiveMaximum
    ) {
      errors.push(`${label}: must be < ${schema.exclusiveMaximum}`);
    }
  }
  if (typeof value === "string") {
    const length = [...value].length;
    if (typeof schema.minLength === "number" && length < schema.minLength) {
      errors.push(
        `${label}: must NOT have fewer than ${schema.minLength} characters`,
      );
    }
    if (typeof schema.maxLength === "number" && length > schema.maxLength) {
      errors.push(
        `${label}: must NOT have more than ${schema.maxLength} characters`,
      );
    }
  }
  if (isRecord(value)) {
    const properties = isRecord(schema.properties) ? schema.properties : {};
    for (const required of Array.isArray(schema.required)
      ? schema.required
      : []) {
      if (typeof required === "string" && !(required in value)) {
        errors.push(`${label}: must have required property "${required}"`);
      }
    }
    for (const [key, propertySchema] of Object.entries(properties)) {
      if (key in value) {
        errors.push(
          ...fallbackSchemaErrors(
            propertySchema,
            value[key],
            `${label}.${key}`,
            components,
            seenRefs,
          ),
        );
      }
    }
  }
  if (Array.isArray(value) && isRecord(schema.items)) {
    value.forEach((item, index) => {
      errors.push(
        ...fallbackSchemaErrors(
          schema.items,
          item,
          `${label}[${index}]`,
          components,
          seenRefs,
        ),
      );
    });
  }
  return errors;
}

function schemaValidator(components: unknown, openApiVersion?: string) {
  const options = { allErrors: true, strict: false } as const;
  const ajv = openApiVersion?.startsWith("3.1")
    ? new Ajv2020({ allErrors: true, strict: false })
    : new Ajv({ allErrors: true, strict: false });
  const schemas =
    isRecord(components) && isRecord(components.schemas)
      ? components.schemas
      : {};
  for (const [name, schema] of Object.entries(schemas)) {
    ajv.addSchema(
      rewriteSchemaReferences(schema) as AnySchema,
      `https://carteiro.invalid/openapi/${encodeURIComponent(name)}`,
    );
  }
  return (schema: unknown, value: unknown, label: string) => {
    if (schema === undefined) return [];
    let validate: ReturnType<typeof ajv.compile>;
    try {
      validate = ajv.compile(rewriteSchemaReferences(schema) as AnySchema);
    } catch (error) {
      return [
        `${label}: could not compile schema: ${error instanceof Error ? error.message : String(error)}`,
      ];
    }
    if (validate(value)) return [];
    return (validate.errors ?? []).map(
      (error) =>
        `${label}${error.instancePath || ""}: ${error.message || "does not match the schema"}`,
    );
  };
}

function parameterValue(value: string, schema: unknown) {
  if (!isRecord(schema)) return value;
  if (schema.type === "integer" || schema.type === "number") {
    if (value.trim() && Number.isFinite(Number(value))) return Number(value);
  }
  if (schema.type === "boolean") {
    if (value === "true") return true;
    if (value === "false") return false;
  }
  if (schema.type === "array") return value.split(",");
  if (schema.type === "object") {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
}

export function validateOpenApiRequest(
  operation: OpenApiOperationContract,
  components: unknown,
  values: {
    pathParams: readonly ParamItem[];
    queryParams: readonly ParamItem[];
    headerParams: readonly ParamItem[];
    reqBody: string;
  },
  openApiVersion?: string,
) {
  const errors: string[] = [];
  let validateSchema: ReturnType<typeof schemaValidator>;
  try {
    validateSchema = schemaValidator(components, openApiVersion);
  } catch (error) {
    return [
      `Could not prepare OpenAPI schemas: ${error instanceof Error ? error.message : String(error)}`,
    ];
  }

  const parameters = [
    ...values.pathParams.map((item) => ({ location: "path", item })),
    ...values.queryParams.map((item) => ({ location: "query", item })),
    ...values.headerParams.map((item) => ({ location: "header", item })),
  ];
  for (const contract of operation.parameters) {
    if (contract.in === "cookie") {
      if (contract.required) {
        errors.push(
          `Required cookie parameter "${contract.name}" cannot be validated because request cookies are managed separately.`,
        );
      }
      continue;
    }
    const item = parameters.find(
      (candidate) =>
        candidate.location === contract.in &&
        candidate.item.key.toLowerCase() === contract.name.toLowerCase(),
    )?.item;
    const hasValue = Boolean(item?.enabled && item.value !== "");
    if (contract.required && !hasValue) {
      errors.push(`${contract.in} parameter "${contract.name}" is required.`);
      continue;
    }
    if (hasValue && item) {
      const mediaType = contract.content
        ? preferredMediaType(contract.content)
        : undefined;
      const parameterSchema =
        contract.schema ??
        (mediaType ? contract.content?.[mediaType]?.schema : undefined);
      errors.push(
        ...validateSchema(
          parameterSchema,
          parameterValue(item.value, parameterSchema),
          `${contract.in} parameter "${contract.name}"`,
        ),
      );
    }
  }

  const requestBody = operation.requestBody;
  if (requestBody) {
    const mediaType = preferredMediaType(requestBody.content);
    const schema = mediaType
      ? requestBody.content[mediaType]?.schema
      : undefined;
    if (!values.reqBody.trim()) {
      if (requestBody.required) errors.push("Request body is required.");
    } else if (schema !== undefined) {
      let bodyValue: unknown = values.reqBody;
      if (mediaType?.includes("json")) {
        try {
          bodyValue = JSON.parse(values.reqBody);
        } catch {
          errors.push("Request body is not valid JSON.");
          bodyValue = undefined;
        }
      }
      if (bodyValue !== undefined) {
        errors.push(...validateSchema(schema, bodyValue, "Request body"));
      }
    }
  }
  return errors;
}

export function syncSavedRequestToTab(request: SavedRequest, tab: Tab) {
  tab.name = request.name;
  tab.method = request.method;
  tab.url = request.url;
  tab.reqBody = request.reqBody || "";
  tab.bodyType = request.bodyType;
  tab.bodyDrafts = request.bodyDrafts ? clone(request.bodyDrafts) : undefined;
  tab.pathParams = (request.pathParams ?? []).map((parameter, index) => ({
    ...parameter,
    id: parameter.id ?? `path-param-${index}`,
    show: parameter.show ?? true,
    isApiKey: parameter.isApiKey ?? false,
  })) as ParamItem[];
  tab.queryParams = (request.queryParams ?? []).map((parameter, index) => ({
    ...parameter,
    id: parameter.id ?? `query-param-${index}`,
    show: parameter.show ?? true,
    isApiKey: parameter.isApiKey ?? false,
  })) as ParamItem[];
  tab.headerParams = (request.headerParams ?? []).map((parameter, index) => ({
    ...parameter,
    id: parameter.id ?? `header-param-${index}`,
    show: parameter.show ?? true,
    isApiKey: parameter.isApiKey ?? false,
  })) as ParamItem[];
  tab.auth = clone(request.auth ?? { type: "none" });
  tab.protocol = request.protocol ?? "http";
  tab.protocolConfig = request.protocolConfig
    ? clone(request.protocolConfig)
    : undefined;
  tab.preRequestScript = request.preRequestScript || "";
  tab.testScript = request.testScript || "";
  tab.postRequestScript = request.postRequestScript || "";
  tab.openApiOperation = request.openApiOperation
    ? clone(request.openApiOperation)
    : undefined;
}
