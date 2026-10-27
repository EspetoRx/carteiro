import type { ResolveFlowVariables } from "../../../types/flows/transport";
import type { HttpResponsePayload } from "../../../types/requests/http";
import type { SavedRequest } from "../../../types/workspaces/workspace";
import { buildHttpResponse } from "./response";

export async function sendWebSocketRequest(
  request: SavedRequest,
  resolveVariables: ResolveFlowVariables,
): Promise<HttpResponsePayload> {
  const targetUrl = resolveVariables(request.url || "").trim();
  if (!targetUrl) {
    throw new Error("WebSocket URL is required.");
  }

  const textPayload = resolveVariables(
    request.protocolConfig?.message ?? request.reqBody ?? "",
  );
  const startedAt = performance.now();

  const responseBody = await new Promise<string>((resolve, reject) => {
    const socket = new WebSocket(targetUrl);
    let receivedMessage = false;
    const timeout = window.setTimeout(() => {
      socket.close();
      reject(new Error("WebSocket request timed out."));
    }, 5000);

    socket.onopen = () => {
      try {
        if (textPayload.trim()) {
          socket.send(textPayload);
        }
      } catch (error) {
        window.clearTimeout(timeout);
        socket.close();
        reject(error);
      }
    };

    socket.onmessage = (event) => {
      receivedMessage = true;
      window.clearTimeout(timeout);
      socket.close();
      resolve(
        typeof event.data === "string"
          ? event.data
          : "Binary WebSocket response received.",
      );
    };

    socket.onerror = () => {
      window.clearTimeout(timeout);
      socket.close();
      reject(new Error("WebSocket connection failed."));
    };

    socket.onclose = () => {
      window.clearTimeout(timeout);
      if (!receivedMessage) resolve("Connected successfully.");
    };
  });

  return buildHttpResponse(
    101,
    "Switching Protocols",
    responseBody,
    { "Content-Type": "text/plain" },
    Math.max(0, Math.round(performance.now() - startedAt)),
  );
}
