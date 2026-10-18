import type { CodeLanguage } from "../../../types/requests/codeGeneration";
import type { SnippetContext } from "./context";

export function generateWebSnippet(target: CodeLanguage, context: SnippetContext): string | undefined {
  const { method, url, body, headerLines, jsHeaders, jsBody } = context;
  switch (target) {
    case "fetch":
    case "node-fetch":
      return `fetch(${JSON.stringify(url)}, {
  method: ${JSON.stringify(method)},
  headers: ${jsHeaders},${body ? `
  body: ${jsBody},` : ""}
})
  .then(response => response.text())
  .then(console.log)
  .catch(console.error);`;
    case "axios":
    case "node-axios":
      return `import axios from "axios";

const response = await axios({
  method: ${JSON.stringify(method.toLowerCase())},
  url: ${JSON.stringify(url)},
  headers: ${jsHeaders},${body ? `
  data: ${jsBody},` : ""}
});
console.log(response.data);`;
    case "javascript-xhr":
      return `const xhr = new XMLHttpRequest();
xhr.open(${JSON.stringify(method)}, ${JSON.stringify(url)});
${headerLines.map(([key, value]) => `xhr.setRequestHeader(${JSON.stringify(key)}, ${JSON.stringify(value)});`).join("\n")}
xhr.onload = () => console.log(xhr.status, xhr.responseText);
xhr.onerror = () => console.error("Request failed");
xhr.send(${body ? jsBody : "null"});`;
    case "javascript-jquery":
      return `$.ajax({
  url: ${JSON.stringify(url)},
  method: ${JSON.stringify(method)},
  headers: ${jsHeaders},${body ? `
  data: ${jsBody},
  contentType: "application/json",` : ""}
}).done(data => console.log(data)).fail((xhr, status, error) => console.error(error));`;
    case "node-native":
      return `      const { request } = require(new URL(${JSON.stringify(url)}).protocol === "https:" ? "node:https" : "node:http");

const req = request(${JSON.stringify(url)}, {
  method: ${JSON.stringify(method)},
  headers: ${jsHeaders}
}, res => {
  let data = "";
  res.setEncoding("utf8");
  res.on("data", chunk => data += chunk);
  res.on("end", () => console.log(data));
});
req.on("error", console.error);
${body ? `req.write(${JSON.stringify(body)});\n` : ""}req.end();`;
    case "node-request":
      return `const request = require("request");

request({
  url: ${JSON.stringify(url)},
  method: ${JSON.stringify(method)},
  headers: ${jsHeaders},${body ? `
  body: ${JSON.stringify(body)},` : ""}
}, (error, response, body) => {
  if (error) throw error;
  console.log(response.statusCode, body);
});`;
    case "node-unirest":
      return `const unirest = require("unirest");

unirest(${JSON.stringify(method)}, ${JSON.stringify(url)})
${headerLines.map(([key, value]) => `  .header(${JSON.stringify(key)}, ${JSON.stringify(value)})`).join("\n")}${body ? `\n  .send(${JSON.stringify(body)})` : ""}
  .end(response => console.log(response.status, response.body));`;
  }
}
