import type { CodeLanguage } from "../../../types/requests/codeGeneration";
import type { SnippetContext } from "./context";

export function generateJvmSnippet(target: CodeLanguage, context: SnippetContext): string | undefined {
  const { method, url, body, headerLines, javaHeaders } = context;
  switch (target) {
    case "java-asynchttp":
      return `import org.asynchttpclient.*;

AsyncHttpClient client = Dsl.asyncHttpClient();
RequestBuilder builder = Dsl.request(${JSON.stringify(method)}, ${JSON.stringify(url)});
${headerLines.map(([key, value]) => `builder.addHeader(${JSON.stringify(key)}, ${JSON.stringify(value)});`).join("\n")}
${body ? `builder.setBody(${JSON.stringify(body)});\n` : ""}client.executeRequest(builder).toCompletableFuture()
    .thenAccept(response -> System.out.println(response.getResponseBody()))
    .join();
client.close();`;
    case "java-nethttp":
      return `import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

HttpRequest.Builder builder = HttpRequest.newBuilder()
    .uri(URI.create(${JSON.stringify(url)}))
    .method(${JSON.stringify(method)}, ${body ? `HttpRequest.BodyPublishers.ofString(${JSON.stringify(body)})` : "HttpRequest.BodyPublishers.noBody()"});
${headerLines.map(([key, value]) => `builder.header(${JSON.stringify(key)}, ${JSON.stringify(value)});`).join("\n")}
HttpResponse<String> response = HttpClient.newHttpClient()
    .send(builder.build(), HttpResponse.BodyHandlers.ofString());
System.out.println(response.body());`;
    case "java-okhttp":
      return `import okhttp3.*;

OkHttpClient client = new OkHttpClient();
RequestBody body = ${body ? `RequestBody.create(${JSON.stringify(body)}, MediaType.parse("application/json"))` : "null"};
Request request = new Request.Builder()
    .url(${JSON.stringify(url)})
${javaHeaders ? `${javaHeaders}\n` : ""}    .method(${JSON.stringify(method)}, body)
    .build();
try (Response response = client.newCall(request).execute()) {
    System.out.println(response.body() != null ? response.body().string() : "");
}`;
    case "java-unirest":
      return `import kong.unirest.Unirest;

var response = Unirest.request(${JSON.stringify(method)}, ${JSON.stringify(url)})
${headerLines.map(([key, value]) => `    .header(${JSON.stringify(key)}, ${JSON.stringify(value)})`).join("\n")}${body ? `\n    .body(${JSON.stringify(body)})` : ""}
    .asString();
System.out.println(response.getBody());`;
    case "kotlin":
      return `import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.OkHttpClient

val client = OkHttpClient()
val body = ${body ? `${JSON.stringify(body)}.toRequestBody("application/json".toMediaType())` : "null"}
val request = Request.Builder()
    .url(${JSON.stringify(url)})
${headerLines.map(([key, value]) => `    .addHeader(${JSON.stringify(key)}, ${JSON.stringify(value)})`).join("\n")}
    .method(${JSON.stringify(method)}, body)
    .build()
client.newCall(request).execute().use { response -> println(response.body?.string()) }`;
  }
}
