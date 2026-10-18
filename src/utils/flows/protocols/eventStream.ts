import type { ResolveFlowVariables } from "../../../types/flows/transport";
import type { HttpResponsePayload } from "../../../types/requests/http";
import type { SavedRequest } from "../../../types/workspaces/workspace";
import { buildHttpResponse } from "./response";

export async function sendEventStreamRequest(
  request: SavedRequest,
  resolveVariables: ResolveFlowVariables,
): Promise<HttpResponsePayload> {
  const targetUrl = resolveVariables(request.url || "").trim();
  if (!targetUrl) {
    throw new Error("EventStream URL is required.");
  }

  const startedAt = performance.now();
  return await new Promise<HttpResponsePayload>((resolve, reject) => {
    const eventSource = new EventSource(targetUrl);
    const timeout = window.setTimeout(() => {
      eventSource.close();
      reject(new Error("EventStream request timed out."));
    }, 10000);

    eventSource.onmessage = (event) => {
      window.clearTimeout(timeout);
      eventSource.close();
      resolve(
        buildHttpResponse(
          200,
          "OK",
          String(event.data),
          { "Content-Type": "text/event-stream" },
          Math.max(0, Math.round(performance.now() - startedAt)),
        ),
      );
    };

    eventSource.onerror = () => {
      window.clearTimeout(timeout);
      eventSource.close();
      reject(new Error("EventStream connection failed."));
    };
  });
}
