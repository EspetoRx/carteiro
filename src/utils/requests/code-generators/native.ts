import type { CodeLanguage } from "../../../types/requests/codeGeneration";
import type { SnippetContext } from "./context";
import { shellQuote } from "./request";

export function generateNativeSnippet(target: CodeLanguage, context: SnippetContext): string | undefined {
  const { method, url, body, headerLines, csharpHeaders } = context;
  switch (target) {
    case "httpie":
      return [
        `http ${method} ${shellQuote(url)}`,
        ...headerLines.map(([key, value]) => `${shellQuote(`${key}:${value}`)}`),
        ...(body ? [`--raw ${shellQuote(body)}`] : []),
      ].join(" \\\n  ");
    case "wget":
      return [
        `wget --method=${method}`,
        ...headerLines.map(([key, value]) => `--header=${shellQuote(`${key}: ${value}`)}`),
        ...(body ? [`--body-data=${shellQuote(body)}`] : []),
        "--output-document=-",
        shellQuote(url),
      ].join(" \\\n  ");
    case "c":
      return `#include <curl/curl.h>

int main(void) {
  CURL *curl = curl_easy_init();
  if (!curl) return 1;
  struct curl_slist *headers = NULL;
${headerLines.map(([key, value]) => `  headers = curl_slist_append(headers, ${JSON.stringify(`${key}: ${value}`)});`).join("\n")}
  curl_easy_setopt(curl, CURLOPT_URL, ${JSON.stringify(url)});
  curl_easy_setopt(curl, CURLOPT_CUSTOMREQUEST, ${JSON.stringify(method)});
  curl_easy_setopt(curl, CURLOPT_HTTPHEADER, headers);
${body ? `  curl_easy_setopt(curl, CURLOPT_POSTFIELDS, ${JSON.stringify(body)});\n` : ""}  CURLcode result = curl_easy_perform(curl);
  curl_slist_free_all(headers);
  curl_easy_cleanup(curl);
  return result == CURLE_OK ? 0 : 1;
}`;
    case "csharp":
      return `using System.Net.Http;
using System.Text;

using var client = new HttpClient();
using var request = new HttpRequestMessage(new HttpMethod(${JSON.stringify(method)}), ${JSON.stringify(url)});
${csharpHeaders}
${body ? `request.Content = new StringContent(${JSON.stringify(body)}, Encoding.UTF8, "application/json");\n` : ""}using var response = await client.SendAsync(request);
Console.WriteLine(await response.Content.ReadAsStringAsync());`;
    case "go":
      return `package main

import (
  "fmt"
  "io"
  "net/http"
${body ? '  "strings"\n' : ""}
)

func main() {
  req, err := http.NewRequest(${JSON.stringify(method)}, ${JSON.stringify(url)}, ${body ? `strings.NewReader(${JSON.stringify(body)})` : "nil"})
  if err != nil { panic(err) }
${headerLines.map(([key, value]) => `  req.Header.Set(${JSON.stringify(key)}, ${JSON.stringify(value)})`).join("\n")}
  resp, err := http.DefaultClient.Do(req)
  if err != nil { panic(err) }
  defer resp.Body.Close()
  result, err := io.ReadAll(resp.Body)
  if err != nil { panic(err) }
  fmt.Println(string(result))
}`;
    case "http":
      return `${method} ${url} HTTP/1.1
Host: ${(() => { try { return new URL(url).host; } catch { return "example.com"; } })()}
${headerLines.map(([key, value]) => `${key}: ${value}`).join("\n")}${body ? `\nContent-Length: ${new TextEncoder().encode(body).length}` : ""}

${body || ""}`;
    case "objective-c":
      return `#import <Foundation/Foundation.h>

NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:[NSURL URLWithString:@${JSON.stringify(url)}]];
request.HTTPMethod = @${JSON.stringify(method)};
${headerLines.map(([key, value]) => `[request setValue:@${JSON.stringify(value)} forHTTPHeaderField:@${JSON.stringify(key)}];`).join("\n")}
${body ? `request.HTTPBody = [@${JSON.stringify(body)} dataUsingEncoding:NSUTF8StringEncoding];\n` : ""}NSURLSessionDataTask *task = [[NSURLSession sharedSession]
    dataTaskWithRequest:request
    completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {
        if (error) { NSLog(@"%@", error); return; }
        NSLog(@"%@", [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding]);
    }];
[task resume];`;
    case "powershell-webrequest":
    case "powershell-restmethod":
      return `$headers = @{\n${headerLines.map(([key, value]) => `  ${key} = ${JSON.stringify(value)}`).join("\n")}\n}
$params = @{
  Uri = ${JSON.stringify(url)}
  Method = ${JSON.stringify(method)}
  Headers = $headers${body ? `\n  Body = ${JSON.stringify(body)}\n  ContentType = "application/json"` : ""}
}
${target === "powershell-webrequest" ? "Invoke-WebRequest" : "Invoke-RestMethod"} @params`;
    case "rust":
      return `use reqwest::header::{HeaderMap, HeaderName, HeaderValue};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let client = reqwest::Client::new();
    let mut headers = HeaderMap::new();
${headerLines.map(([key, value]) => `    headers.insert(HeaderName::from_bytes(${JSON.stringify(key.toLowerCase())}.as_bytes())?, HeaderValue::from_str(${JSON.stringify(value)})?);`).join("\n")}
    let response = client
        .request(reqwest::Method::${method}, ${JSON.stringify(url)})
        .headers(headers)${body ? `\n        .body(${JSON.stringify(body)})` : ""}
        .send()
        .await?;
    println!("{}", response.text().await?);
    Ok(())
}`;
    case "swift":
      return `import Foundation

var request = URLRequest(url: URL(string: ${JSON.stringify(url)})!)
request.httpMethod = ${JSON.stringify(method)}
${headerLines.map(([key, value]) => `request.setValue(${JSON.stringify(value)}, forHTTPHeaderField: ${JSON.stringify(key)})`).join("\n")}
${body ? `request.httpBody = ${JSON.stringify(body)}.data(using: .utf8)\n` : ""}let task = URLSession.shared.dataTask(with: request) { data, response, error in
    if let error = error { print(error); return }
    if let data = data { print(String(data: data, encoding: .utf8) ?? "") }
}
task.resume()`;
  }
}
