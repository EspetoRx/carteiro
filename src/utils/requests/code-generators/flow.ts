import type { CodeLanguage, FlowCodeRequest } from "../../../types/requests/codeGeneration";
import {
  supportsRequestBody
} from "../../../types/requests/http";
import { getEffectiveHeaders, getRequestUrl, resolve } from "./request";
import { generateCurl } from "./standard";
import { generateTargetSnippet } from "./target";

export function jsonValueOrString(value: string) {
  if (!value.trim()) return null;
  try {
    return JSON.stringify(JSON.parse(value));
  } catch {
    return JSON.stringify(value);
  }
}

export function flowStepTitle(request: FlowCodeRequest, index: number) {
  return `Step ${request.flowStepNumber || index + 1}: ${(request.name || request.url || "Request").replace(/[\r\n]/g, " ")}`;
}

export function safeComment(value: string) {
  return value.replace(/[\r\n]/g, " ");
}

export function commentPrefixFor(lang: CodeLanguage) {
  if (lang === "http") return "###";
  if (
    ["curl", "httpie", "wget", "python", "python3", "python-requests", "r", "ruby-native", "ruby-faraday", "powershell-webrequest", "powershell-restmethod"].includes(lang)
  ) {
    return "#";
  }
  if (lang === "clojure") return ";";
  return "//";
}

export function generateFlowCodeSnippet(
  requests: FlowCodeRequest[],
  lang: CodeLanguage,
  resolveFn?: (v: string) => string,
  flowName = "Flow",
  missingRequestIds: string[] = [],
) {
  const commentPrefix = commentPrefixFor(lang);
  const missingComments = missingRequestIds.map(
    (id) => `${commentPrefix} Skipped flow step: request "${safeComment(id)}" was not found.`,
  );
  if (!requests.length) {
    return [
      `${commentPrefix} ${safeComment(flowName)} has no available requests.`,
      ...missingComments,
    ].join("\n");
  }

  if (!["curl", "fetch", "axios", "python"].includes(lang)) {
    return [
      `${commentPrefix} ${safeComment(flowName)}`,
      ...missingComments,
      ...requests.flatMap((request, index) => [
        `\n${commentPrefix} ${flowStepTitle(request, index)}`,
        generateTargetSnippet(request, lang, resolveFn),
      ]),
    ].join("\n");
  }

  if (lang === "curl") {
    return [
      `# ${safeComment(flowName)}`,
      ...missingComments,
      ...requests.flatMap((request, index) => [
        `\n# ${flowStepTitle(request, index)}`,
        generateCurl(request, resolveFn),
      ]),
    ].join("\n");
  }

  if (lang === "fetch") {
    const lines = [
      `// ${safeComment(flowName)}`,
      ...missingComments,
      "async function runFlow() {",
    ];
    requests.forEach((request, index) => {
      const responseName = `response${index + 1}`;
      const dataName = `data${index + 1}`;
      const headers = getEffectiveHeaders(request, resolveFn);
      const url = getRequestUrl(request, resolveFn);
      const method = request.method.toUpperCase();
      const body = supportsRequestBody(method)
        ? jsonValueOrString(resolve(request.reqBody || "", resolveFn))
        : null;
      lines.push(`  // ${flowStepTitle(request, index)}`);
      if (body !== null) {
        lines.push(`  const ${dataName}Input = ${body};`);
      }
      lines.push(
        `  const ${responseName} = await fetch(${JSON.stringify(url)}, {`,
      );
      lines.push(`    method: ${JSON.stringify(method)},`);
      if (Object.keys(headers).length) {
        lines.push(`    headers: ${JSON.stringify(headers, null, 2)},`);
      }
      if (body !== null) {
        lines.push(
          `    body: typeof ${dataName}Input === "string" ? ${dataName}Input : JSON.stringify(${dataName}Input),`,
        );
      }
      lines.push("  });");
      lines.push(
        `  const ${dataName}Text = await ${responseName}.text();`,
        `  let ${dataName};`,
        `  try { ${dataName} = JSON.parse(${dataName}Text); } catch { ${dataName} = ${dataName}Text; }`,
      );
    });
    lines.push("  return {");
    requests.forEach((_, index) =>
      lines.push(`    response${index + 1}, data${index + 1},`),
    );
    lines.push("  };", "}", "", "runFlow().catch(console.error);");
    return lines.join("\n");
  }

  if (lang === "axios") {
    const lines = [
      `import axios from "axios";`,
      "",
      `// ${safeComment(flowName)}`,
      ...missingComments,
      "async function runFlow() {",
    ];
    requests.forEach((request, index) => {
      const responseName = `response${index + 1}`;
      const headers = getEffectiveHeaders(request, resolveFn);
      const url = getRequestUrl(request, resolveFn);
      const method = request.method.toLowerCase();
      const body = supportsRequestBody(method)
        ? jsonValueOrString(resolve(request.reqBody || "", resolveFn))
        : null;
      lines.push(`  // ${flowStepTitle(request, index)}`);
      lines.push(
        `  const ${responseName} = await axios({`,
        `    method: ${JSON.stringify(method)},`,
        `    url: ${JSON.stringify(url)},`,
      );
      if (Object.keys(headers).length) {
        lines.push(`    headers: ${JSON.stringify(headers, null, 2)},`);
      }
      if (body !== null) lines.push(`    data: ${body},`);
      lines.push("  });", `  const data${index + 1} = ${responseName}.data;`);
    });
    lines.push("  return [");
    requests.forEach((_, index) => lines.push(`    response${index + 1}.data,`));
    lines.push("  ];", "}", "", "runFlow().catch(console.error);");
    return lines.join("\n");
  }

  const lines = [
    `import json`,
    `import requests`,
    "",
    `# ${safeComment(flowName)}`,
    ...missingComments,
  ];
  requests.forEach((request, index) => {
    const responseName = `response${index + 1}`;
    const method = request.method.toLowerCase();
    const url = getRequestUrl(request, resolveFn);
    const headers = getEffectiveHeaders(request, resolveFn);
    const rawBody = resolve(request.reqBody || "", resolveFn);
    let bodyArgument = "";
    if (supportsRequestBody(method) && rawBody) {
      try {
        JSON.parse(rawBody);
        bodyArgument = `, json=json.loads(${JSON.stringify(rawBody)})`;
      } catch {
        bodyArgument = `, data=${JSON.stringify(rawBody)}`;
      }
    }
    lines.push(
      ``,
      `# ${flowStepTitle(request, index)}`,
      `${responseName} = requests.request(`,
      `    ${JSON.stringify(method.toUpperCase())},`,
      `    ${JSON.stringify(url)},`,
      `    headers=${JSON.stringify(headers)},${bodyArgument}`,
      `)`,
      `try:`,
      `    data${index + 1} = ${responseName}.json()`,
      `except ValueError:`,
      `    data${index + 1} = ${responseName}.text`,
    );
  });
  lines.push(
    "",
    `flow_data = [${requests.map((_, index) => `data${index + 1}`).join(", ")}]`,
  );
  return lines.join("\n");
}
