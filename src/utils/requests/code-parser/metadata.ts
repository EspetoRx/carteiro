import type { HttpMethod } from "../../../types/requests/http";
import { decodeString } from "./expressions";

export function extractUrl(source: string) {
  const keyedUrl =
    /(?:--url(?:=|\s+)|\burl\s*[:=]\s*|\.url\s*\(\s*|URI\.create\s*\(\s*|URI\.parse\s*\(\s*|URL\s*\(\s*|URLWithString\s*:\s*@?|URL\s*\(\s*string\s*:\s*|new\s+URL\s*\(\s*)["'](https?:\/\/[^"']+)["']/i.exec(
      source,
    );
  if (keyedUrl) return decodeString(`"${keyedUrl[1]}"`);

  const requestLine = /^\s*[!#$%&'*+.^_`|~0-9A-Za-z-]+\s+(https?:\/\/\S+)/im.exec(source);
  if (requestLine) return requestLine[1].replace(/[),;]+$/, "");

  const literalUrl = /https?:\\?\/\\?\/[^\s"'`<>),;]+/i.exec(source);
  if (!literalUrl) return null;
  return literalUrl[0]
    .replace(/\\\//g, "/")
    .replace(/\\u0026/g, "&")
    .replace(/[),;]+$/, "");
}

export function extractMethod(source: string): HttpMethod {
  if (/(?:^|\s)(?:-I|--head)\b/.test(source)) return "HEAD";
  if (/CURLOPT_NOBODY\s*[,=]>?\s*(?:true|1)\b/i.test(source)) return "HEAD";
  if (/CURLOPT_POST\s*[,=]>?\s*(?:true|1)\b/i.test(source)) return "POST";
  if (/CURLOPT_HTTPGET\s*[,=]>?\s*(?:true|1)\b/i.test(source)) return "GET";

  const directCall =
    /(?:requests|axios|client|\$http|http)\.(get|post|put|patch|delete|head|options)\s*\(/i.exec(
      source,
    );
  if (directCall) {
    return directCall[1].toUpperCase() as HttpMethod;
  }

  const patterns = [
    /(?:--request(?:=|\s+)|(?:^|\s)-X\s+)([!#$%&'*+.^_`|~0-9A-Za-z-]+)/i,
    /(?:--method=|:\s*method\s*[:=]\s*|method\s*[:=]\s*)["']?([A-Za-z-]+)["']?/i,
    /:method\s+:?([A-Za-z-]+)/i,
    /^\s*([A-Za-z-]+)\s+\S+\s+HTTP\/\d/i,
    /^\s*http\s+([A-Za-z-]+)\s+['"]?https?:/im,
    /HttpMethod\.(Get|Post|Put|Patch|Delete|Head|Options)\b/i,
    /METH_(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/i,
    /CURLOPT_CUSTOMREQUEST\s*[,=]>?\s*["']([A-Za-z-]+)["']/i,
    /(?:\.open|\.request|\.run_request|\.method|VERB|Dsl\.request|new\s+Request|new\s+HttpRequestMessage|new\s+HttpRequest|Client\.Request)\s*\(\s*["']([A-Za-z-]+)["']/i,
    /(?:->request|unirest|http\\Client\\Request)\s*\(\s*['"]?([A-Za-z-]+)\b/i,
    /reqwest::Method::([A-Za-z-]+)\b/i,
    /http\.NewRequest\s*\(\s*["']([A-Za-z-]+)["']/i,
    /Net::HTTP::([A-Za-z-]+)\b/i,
    /HttpRequest::METH_(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/i,
    /Unirest\.(get|post|put|patch|delete|head|options)\s*\(/i,
    /HTTP::Client\.exec\s*\(\s*["']([A-Za-z-]+)["']/i,
    /request\.HTTPMethod\s*=\s*@?["']([A-Za-z-]+)["']/i,
    /Client\.call[\s\S]{0,160}?\s`([A-Za-z-]+)\b/i,
    /HttpRequestMessage\(\s*HttpMethod\.(Get|Post|Put|Patch|Delete|Head|Options)/i,
  ];

  for (const pattern of patterns) {
    const match = pattern.exec(source);
    if (match) {
      const clean = match[1].replace(/^["']+|["']+$/g, "").toUpperCase();
      return clean as HttpMethod;
    }
  }
  return "GET";
}

export function detectLanguage(source: string) {
  const checks: Array<[RegExp, string]> = [
    [/curl\s+(?:--|-[A-Za-z])/, "Shell · cURL"],
    [/^\s*http\s+[!#$%&'*+.^_`|~0-9A-Za-z-]+\s/im, "Shell · HTTPie"],
    [/wget\s+--method=/i, "Shell · wget"],
    [/CURLOPT_POSTFIELDS|curl_init\(/, "PHP · cURL"],
    [/CURLOPT_CUSTOMREQUEST|curl_easy_setopt/i, "C · libcurl"],
    [/clj-http\.client|http\/request/i, "Clojure · clj-http"],
    [/HTTP::Client\.exec|require ["']http\/client/i, "Crystal · HTTP::Client"],
    [/HttpRequestMessage|HttpClient/, "C# · HttpClient"],
    [/http\.NewRequest|http\.Head|http\.Get|http\.Post|package main[\s\S]*net\/http/, "Go · net/http"],
    [/HTTP\/1\.[01]/, "HTTP · Raw request"],
    [/org\.asynchttpclient|asyncHttpClient/, "Java · AsyncHttpClient"],
    [/java\.net\.http\.HttpClient|BodyPublishers/, "Java · HttpClient"],
    [/val\s+client\s*=\s*OkHttpClient|import okhttp3\.MediaType\.Companion/, "Kotlin · OkHttp"],
    [/okhttp3|OkHttpClient/, "Java/Kotlin · OkHttp"],
    [/kong\.unirest|Unirest\./, "Java · Unirest"],
    [/unirest\s*\(/, "Node.js · Unirest"],
    [/XMLHttpRequest|\.open\(["'][!#$%&'*+.^_`|~0-9A-Za-z-]+/i, "JavaScript · XHR"],
    [/require\(["']axios/, "Node.js · Axios"],
    [/from ["']axios|axios\(/, "JavaScript · Axios"],
    [/jQuery|\$\.ajax\(/, "JavaScript · jQuery"],
    [/require\(["']request["']\)/, "Node.js · request"],
    [/require\(["']node:(?:http|https)["']\)|require\(new URL\(/, "Node.js · Native"],
    [/NSURLSession|NSMutableURLRequest/, "Objective-C · NSURLSession"],
    [/Cohttp|Lwt_main/, "OCaml · Cohttp"],
    [/GuzzleHttp\\\\Client|GuzzleHttp\\Client/, "PHP · Guzzle"],
    [/new HttpRequest\(/, "PHP · HTTP v1"],
    [/new http\\\\Client\\\\Request|new http\\Client\\Request/, "PHP · HTTP v2"],
    [/Invoke-WebRequest/, "PowerShell · Invoke-WebRequest"],
    [/Invoke-RestMethod/, "PowerShell · Invoke-RestMethod"],
    [/urllib\.request/, "Python 3 · urllib"],
    [/import requests/, "Python · Requests"],
    [/library\(httr\)|VERB\(/, "R · httr"],
    [/Net::HTTP|require ["']net\/http/, "Ruby · Net::HTTP"],
    [/Faraday\.new|require ["']faraday/, "Ruby · Faraday"],
    [/reqwest::|reqwest::Client/, "Rust · reqwest"],
    [/URLSession\.shared|URLRequest\(url:/, "Swift · URLSession"],
    [/from ["']node-fetch|require\(["']node-fetch/, "Node.js · Fetch"],
    [/fetch\(/, "JavaScript · Fetch"],
  ];
  return checks.find(([pattern]) => pattern.test(source))?.[1] ?? "Unknown code";
}
