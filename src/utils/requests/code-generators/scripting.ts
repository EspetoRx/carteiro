import type { CodeLanguage } from "../../../types/requests/codeGeneration";
import type { SnippetContext } from "./context";
import { phpQuote } from "./request";

export function generateScriptingSnippet(target: CodeLanguage, context: SnippetContext): string | undefined {
  const {
    method,
    url,
    body,
    headersJson,
    headerLines,
    pythonHeaders,
    pythonBody,
    phpHeaders,
  } = context;
  switch (target) {
    case "clojure":
      return `(require '[clj-http.client :as http])

(def response
  (http/request
   {:method :${method.toLowerCase()}
    :url ${JSON.stringify(url)}
    :headers ${headersJson}${body ? `\n    :body ${JSON.stringify(body)}` : ""}}))
(println (:status response) (:body response))`;
    case "crystal":
      return `require "http/client"

uri = URI.parse(${JSON.stringify(url)})
headers = HTTP::Headers{
${headerLines.map(([key, value]) => `  ${JSON.stringify(key)} => ${JSON.stringify(value)},`).join("\n")}
}
response = HTTP::Client.exec(${JSON.stringify(method)}, uri, headers: headers${body ? `, body: ${JSON.stringify(body)}` : ""})
puts response.status_code
puts response.body`;
    case "ocaml":
      return `open Lwt.Infix
open Cohttp
open Cohttp_lwt_unix

let headers = Header.of_list [
${headerLines.map(([key, value]) => `  (${JSON.stringify(key)}, ${JSON.stringify(value)});`).join("\n")}
]
let body = ${body ? `Cohttp_lwt.Body.of_string ${JSON.stringify(body)}` : "Cohttp_lwt.Body.empty"}
let () =
  Client.call ~headers ~body \`${method} (Uri.of_string ${JSON.stringify(url)})
  >>= fun (_response, body) -> Cohttp_lwt.Body.to_string body >|= print_endline
  |> Lwt_main.run`;
    case "php-curl":
      return `<?php
$curl = curl_init();
curl_setopt_array($curl, [
    CURLOPT_URL => ${phpQuote(url)},
    CURLOPT_CUSTOMREQUEST => ${phpQuote(method)},
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => [${headerLines.map(([key, value]) => phpQuote(`${key}: ${value}`)).join(", ")}],${body ? `
    CURLOPT_POSTFIELDS => ${phpQuote(body)},` : ""}
]);
$response = curl_exec($curl);
if ($response === false) { throw new RuntimeException(curl_error($curl)); }
curl_close($curl);
echo $response;`;
    case "php-guzzle":
      return `<?php
require "vendor/autoload.php";

$client = new GuzzleHttp\\Client();
$response = $client->request(${phpQuote(method)}, ${phpQuote(url)}, [
    "headers" => ${phpHeaders},${body ? `
    "body" => ${phpQuote(body)},` : ""}
]);
echo $response->getBody();`;
    case "php-http1":
      return `<?php
$request = new HttpRequest(${phpQuote(url)}, HttpRequest::METH_${method});
$request->setHeaders(${phpHeaders});
${body ? `$request->setBody(${phpQuote(body)});\n` : ""}$request->send();
echo $request->getResponseBody();`;
    case "php-http2":
      return `<?php
$client = new http\\Client();
$request = new http\\Client\\Request(${phpQuote(method)}, ${phpQuote(url)}, [
    "headers" => ${phpHeaders},${body ? `
    "body" => ${phpQuote(body)},` : ""}
]);
$client->enqueue($request)->send();
echo $client->getResponse($request)->getBody();`;
    case "python":
    case "python-requests":
      return `import requests

url = ${JSON.stringify(url)}
headers = ${pythonHeaders}
${body ? `payload = ${pythonBody}\n` : ""}response = requests.request(
    ${JSON.stringify(method)},
    url,
    headers=headers,${body ? "\n    data=payload," : ""}
)
print(response.status_code)
print(response.text)`;
    case "python3":
      return `import urllib.request

url = ${JSON.stringify(url)}
headers = ${pythonHeaders}
request = urllib.request.Request(
    url,
    headers=headers,
    method=${JSON.stringify(method)},${body ? `\n    data=${JSON.stringify(body)}.encode("utf-8"),` : ""}
)
with urllib.request.urlopen(request) as response:
    print(response.status)
    print(response.read().decode("utf-8"))`;
    case "r":
      return `library(httr)

response <- VERB(
  ${JSON.stringify(method)},
  ${JSON.stringify(url)},
  add_headers(.headers = c(${headerLines.map(([key, value]) => `${JSON.stringify(key)} = ${JSON.stringify(value)}`).join(", ")}))${body ? `,\n  body = ${JSON.stringify(body)},\n  encode = "raw"` : ""}
)
content(response, "text")`;
    case "ruby-native":
      return `require "net/http"
require "uri"

uri = URI(${JSON.stringify(url)})
request = Net::HTTP::${method[0]}${method.slice(1).toLowerCase()}.new(uri)
${headerLines.map(([key, value]) => `request[${JSON.stringify(key)}] = ${JSON.stringify(value)}`).join("\n")}
${body ? `request.body = ${JSON.stringify(body)}\n` : ""}response = Net::HTTP.start(uri.hostname, uri.port, use_ssl: uri.scheme == "https") do |http|
  http.request(request)
end
puts response.body`;
    case "ruby-faraday":
      return `require "faraday"

response = Faraday.new do |connection|
${headerLines.map(([key, value]) => `  connection.headers[${JSON.stringify(key)}] = ${JSON.stringify(value)}`).join("\n")}
end.run_request(${JSON.stringify(method.toLowerCase())}, ${JSON.stringify(url)}${body ? `, ${JSON.stringify(body)}` : ""})
puts response.body`;
  }
}
