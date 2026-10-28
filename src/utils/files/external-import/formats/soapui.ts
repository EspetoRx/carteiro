import type { AuthConfig } from "../../../../types/requests/http";
import { BundleBuilder, fileBaseName } from "../shared";
import type { RawParam, RawRequest } from "../types";
import { type FormatParser } from "./common";
import { childNamed, childrenNamed, descendants, localName, parseXml, textOf, type XmlNode } from "./xml";

function joinUrl(endpoint: string, path: string) {
  if (!path) return endpoint;
  return `${endpoint.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

/** Query parameters stored as `<con:parameters><entry key value/></con:parameters>`. */
function parameters(node: XmlNode | undefined): RawParam[] {
  return childNamed(node, "parameters")?.children
    .filter((child) => localName(child) === "entry")
    .map((entry) => ({ key: entry.attrs.key ?? "", value: entry.attrs.value ?? "", enabled: true })) ?? [];
}

/** Headers are kept in a `request-headers` setting holding an escaped XML fragment. */
function headers(node: XmlNode | undefined): RawParam[] {
  const setting = childrenNamed(childNamed(node, "settings"), "setting").find((item) => /request-headers$/.test(item.attrs.id ?? ""));
  const fragment = textOf(setting);
  return [...fragment.matchAll(/key="([^"]*)"\s+value="([^"]*)"/g)].map(([, key, value]) => ({ key, value, enabled: true }));
}

/** `<con:credentials>` holds Basic, NTLM or Digest credentials set on the request. */
function credentials(node: XmlNode | undefined): AuthConfig | undefined {
  const element = childNamed(node, "credentials");
  const username = textOf(childNamed(element, "username"));
  if (!element || !username) return undefined;
  const password = textOf(childNamed(element, "password"));
  const profile = `${textOf(childNamed(element, "selectedAuthProfile"))} ${textOf(childNamed(element, "authType"))}`;
  if (/ntlm/i.test(profile)) {
    return { type: "ntlm", ntlmUsername: username, ntlmPassword: password, ntlmDomain: textOf(childNamed(element, "domain")), ntlmWorkstation: "" };
  }
  if (/digest/i.test(profile)) return { type: "digest", digestUsername: username, digestPassword: password };
  return { type: "basic", basicUsername: username, basicPassword: password };
}

function restRequest(request: XmlNode, method: string, url: string, name: string): RawRequest {
  return {
    name,
    method,
    url,
    queryParams: parameters(request),
    headers: headers(request),
    auth: credentials(request),
    body: textOf(childNamed(request, "request")),
  };
}

function soapRequest(request: XmlNode, action: string, name: string, fallbackEndpoint: string): RawRequest {
  const extra = headers(request);
  return {
    name,
    method: "POST",
    url: textOf(childNamed(request, "endpoint")) || fallbackEndpoint,
    headers: [
      { key: "Content-Type", value: "text/xml;charset=UTF-8", enabled: true },
      ...(action ? [{ key: "SOAPAction", value: action, enabled: true }] : []),
      ...extra,
    ],
    auth: credentials(request),
    body: textOf(childNamed(request, "request")),
  };
}

function properties(node: XmlNode | undefined): RawParam[] {
  return childrenNamed(childNamed(node, "properties"), "property").map((property) => ({
    key: textOf(childNamed(property, "name")),
    value: textOf(childNamed(property, "value")),
    enabled: true,
  }));
}

/** SoapUI / ReadyAPI project XML (`<con:soapui-project>`). */
export const soapuiParser: FormatParser = {
  id: "soapui",
  detect: ({ text }) => /<(\w+:)?soapui-project\b/.test(text),
  parse: ({ text, file }) => {
    const project = descendants(parseXml(text), "soapui-project")[0];
    const builder = new BundleBuilder("soapui", project?.attrs.name || fileBaseName(file.name), "soapui");
    if (!project) return [builder.bundle];

    const interfaces = childrenNamed(project, "interface");
    const resourcePaths = new Map<string, string>();
    const operationActions = new Map<string, string>();
    for (const service of interfaces) {
      const folderId = builder.addFolder(service.attrs.name ?? "Interface");
      const defaultEndpoint = textOf(childNamed(childNamed(service, "endpoints"), "endpoint"));
      const visitResource = (resource: XmlNode, parentPath: string, parentFolder: string) => {
        const path = joinUrl(parentPath, resource.attrs.path ?? "");
        resourcePaths.set(`${service.attrs.name}|${resource.attrs.name}`, path);
        const resourceFolder = builder.addFolder(resource.attrs.name || resource.attrs.path || "Resource", parentFolder);
        for (const method of childrenNamed(resource, "method")) {
          const requests = childrenNamed(method, "request");
          for (const request of requests) {
            const endpoint = textOf(childNamed(request, "endpoint")) || defaultEndpoint;
            const name = requests.length > 1
              ? `${method.attrs.name ?? ""} - ${request.attrs.name ?? ""}`
              : method.attrs.name || request.attrs.name || "";
            builder.addRequest(restRequest(request, method.attrs.method || "GET", joinUrl(endpoint, path), name), resourceFolder);
          }
        }
        for (const child of childrenNamed(resource, "resource")) visitResource(child, path, resourceFolder);
      };
      for (const resource of childrenNamed(service, "resource")) visitResource(resource, "", folderId);
      for (const operation of childrenNamed(service, "operation")) {
        const action = operation.attrs.action ?? "";
        operationActions.set(`${service.attrs.name}|${operation.attrs.name}`, action);
        for (const call of childrenNamed(operation, "call")) {
          builder.addRequest(soapRequest(call, action, `${operation.attrs.name ?? ""} - ${call.attrs.name ?? ""}`, defaultEndpoint), folderId);
        }
      }
    }

    const suites = childrenNamed(project, "testSuite");
    for (const suite of suites) {
      const suiteFolder = builder.addFolder(suite.attrs.name ?? "TestSuite");
      for (const testCase of childrenNamed(suite, "testCase")) {
        const caseFolder = builder.addFolder(testCase.attrs.name ?? "TestCase", suiteFolder);
        const ids: string[] = [];
        for (const step of childrenNamed(testCase, "testStep")) {
          if (step.attrs.disabled === "true") continue;
          const config = childNamed(step, "config");
          const type = (step.attrs.type ?? "").toLowerCase();
          let raw: RawRequest | undefined;
          if (type === "restrequest") {
            const request = childNamed(config, "restRequest");
            const path = config?.attrs.resourcePath ?? "";
            const method = request?.attrs.method || config?.attrs.method || "GET";
            if (request) raw = restRequest(request, method, joinUrl(textOf(childNamed(request, "endpoint")), path), step.attrs.name ?? "");
          } else if (type === "httprequest" && config) {
            raw = restRequest(config, config.attrs.method || "GET", textOf(childNamed(config, "endpoint")), step.attrs.name ?? "");
          } else if (type === "request" && config) {
            const action = operationActions.get(`${textOf(childNamed(config, "interface"))}|${textOf(childNamed(config, "operation"))}`) ?? "";
            const request = childNamed(config, "request");
            if (request) raw = soapRequest(request, action, step.attrs.name ?? "", "");
          }
          const added = raw ? builder.addRequest(raw, caseFolder) : undefined;
          if (added) ids.push(added.id);
        }
        builder.addFlow(
          suites.length > 1 ? `${suite.attrs.name ?? ""} / ${testCase.attrs.name ?? ""}` : testCase.attrs.name ?? "",
          ids,
        );
      }
    }

    // SoapUI open source only has project properties; ReadyAPI adds named environments.
    const projectProperties = properties(project);
    const environments = descendants(project, "environment");
    if (projectProperties.length) {
      builder.addEnvironment(
        environments.length ? `${builder.bundle.name} (propriedades do projeto)` : builder.bundle.name,
        projectProperties,
      );
    }
    for (const environment of environments) {
      const variables = descendants(environment, "property").map((property) => ({
        key: textOf(childNamed(property, "name")),
        value: textOf(childNamed(property, "value")),
        enabled: true,
      }));
      builder.addEnvironment(environment.attrs.name ?? "Environment", variables);
    }
    return [builder.bundle];
  },
};
