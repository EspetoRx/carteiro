import type { ResolveFlowVariables } from "../../../types/flows/transport";
import type { HttpResponsePayload } from "../../../types/requests/http";
import type { SavedRequest } from "../../../types/workspaces/workspace";
import { buildHttpResponse } from "./response";

export async function sendSocketIoRequest(
  request: SavedRequest,
  resolveVariables: ResolveFlowVariables,
): Promise<HttpResponsePayload> {
  const rawTarget = resolveVariables(request.url || "").trim();
  if (!rawTarget) {
    throw new Error("Socket.IO URL is required.");
  }

  let targetUrl = rawTarget;
  if (targetUrl.startsWith("http://")) {
    targetUrl = targetUrl.replace("http://", "ws://");
  } else if (targetUrl.startsWith("https://")) {
    targetUrl = targetUrl.replace("https://", "wss://");
  }
  if (!targetUrl.includes("/socket.io/")) {
    const delimiter = targetUrl.includes("?") ? "&" : "?";
    targetUrl = `${targetUrl.replace(/\/$/, "")}/socket.io/${delimiter}EIO=4&transport=websocket`;
  }

  const eventName = String(request.protocolConfig?.event || "message").trim();
  const message = resolveVariables(
    request.protocolConfig?.message ?? request.reqBody ?? "Hello from Carteiro!",
  );
  let acknowledgedMessage = "Connected successfully.";
  let responseStatus = 101;
  const startedAt = performance.now();

  await new Promise<void>((resolve, reject) => {
    const socket = new WebSocket(targetUrl);
    const timeout = window.setTimeout(() => {
      socket.close();
      reject(new Error("Socket.IO request timed out."));
    }, 8000);

    socket.onopen = () => {
      try {
        socket.send("40");
      } catch (error) {
        window.clearTimeout(timeout);
        reject(error);
      }
    };

    socket.onmessage = (event) => {
      const raw = typeof event.data === "string" ? event.data : "";
      if (raw === "2") {
        socket.send("3");
        return;
      }
      if (raw.startsWith("40")) {
        try {
          const packet = `42${JSON.stringify([eventName, JSON.parse(message) || message])}`;
          socket.send(packet);
          acknowledgedMessage = message;
        } catch {
          const fallbackPacket = `42${JSON.stringify([eventName, message])}`;
          socket.send(fallbackPacket);
          acknowledgedMessage = message;
        }
        return;
      }
      if (raw.startsWith("42")) {
        try {
          const parsed = JSON.parse(raw.substring(2));
          const payload = typeof parsed[1] === "object"
            ? JSON.stringify(parsed[1], null, 2)
            : String(parsed[1]);
          acknowledgedMessage = payload;
        } catch {
          acknowledgedMessage = raw;
        }
      }
      if (raw.startsWith("44")) {
        responseStatus = 401;
        try {
          const parsed = JSON.parse(raw.substring(2));
          acknowledgedMessage =
            typeof parsed[1] === "object"
              ? JSON.stringify(parsed[1], null, 2)
              : String(parsed[1] || "Socket.IO server rejected the event.");
        } catch {
          acknowledgedMessage = raw;
        }
      }
      window.clearTimeout(timeout);
      socket.close();
      resolve();
    };

    socket.onerror = () => {
      window.clearTimeout(timeout);
      socket.close();
      reject(new Error("Socket.IO connection failed."));
    };
  });

  return buildHttpResponse(
    responseStatus,
    responseStatus === 101 ? "Switching Protocols" : "Unauthorized",
    acknowledgedMessage,
    { "Content-Type": "text/plain" },
    Math.max(0, Math.round(performance.now() - startedAt)),
  );
}
