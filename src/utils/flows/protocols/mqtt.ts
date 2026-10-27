import type { ResolveFlowVariables } from "../../../types/flows/transport";
import type { HttpResponsePayload } from "../../../types/requests/http";
import type { SavedRequest } from "../../../types/workspaces/workspace";
import { buildHttpResponse } from "./response";

export async function sendMqttRequest(
  request: SavedRequest,
  resolveVariables: ResolveFlowVariables,
): Promise<HttpResponsePayload> {
  const targetUrl = resolveVariables(request.url || "").trim();
  if (!targetUrl) {
    throw new Error("MQTT broker URL is required.");
  }

  const topic = String(request.protocolConfig?.topic || "carteiro/test/topic").trim();
  const payload = resolveVariables(
    request.protocolConfig?.payload ?? request.reqBody ?? '{"status":"online"}',
  );
  const startedAt = performance.now();

  function buildMqttConnectPacket(clientId: string): Uint8Array {
    const protocolName = new TextEncoder().encode("MQTT");
    const clientBytes = new TextEncoder().encode(clientId);
    const varHeaderLen = 10;
    const payloadLen = 2 + clientBytes.length;
    const remLen = varHeaderLen + payloadLen;
    const packet = new Uint8Array(2 + remLen);

    packet[0] = 0x10;
    packet[1] = remLen;

    let idx = 2;
    packet[idx++] = 0x00;
    packet[idx++] = 0x04;
    packet.set(protocolName, idx);
    idx += 4;
    packet[idx++] = 0x04;
    packet[idx++] = 0x02;
    packet[idx++] = 0x00;
    packet[idx++] = 0x3c;
    packet[idx++] = (clientBytes.length >> 8) & 0xff;
    packet[idx++] = clientBytes.length & 0xff;
    packet.set(clientBytes, idx);

    return packet;
  }

  await new Promise<void>((resolve, reject) => {
    const socket = new WebSocket(targetUrl, ["mqtt"]);
    socket.binaryType = "arraybuffer";
    const timeout = window.setTimeout(() => {
      socket.close();
      reject(new Error("MQTT request timed out."));
    }, 8000);

    socket.onopen = () => {
      const clientId = `carteiro_${Math.random().toString(36).substring(2, 8)}`;
      socket.send(buildMqttConnectPacket(clientId));
    };

    socket.onmessage = (event) => {
      const data = new Uint8Array(event.data as ArrayBuffer);
      if ((data[0] >> 4) === 2) {
        const topicBytes = new TextEncoder().encode(topic);
        const payloadBytes = new TextEncoder().encode(payload);
        const remLen = 2 + topicBytes.length + payloadBytes.length;
        const frame = new Uint8Array(2 + remLen);
        frame[0] = 0x30;
        frame[1] = remLen;
        frame[2] = (topicBytes.length >> 8) & 0xff;
        frame[3] = topicBytes.length & 0xff;
        frame.set(topicBytes, 4);
        frame.set(payloadBytes, 4 + topicBytes.length);
        socket.send(frame);
        window.clearTimeout(timeout);
        socket.close();
        resolve();
      }
    };

    socket.onerror = () => {
      window.clearTimeout(timeout);
      socket.close();
      reject(new Error("MQTT connection failed."));
    };
  });

  return buildHttpResponse(
    200,
    "OK",
    JSON.stringify({ topic, payload }, null, 2),
    { "Content-Type": "application/json" },
    Math.max(0, Math.round(performance.now() - startedAt)),
  );
}
