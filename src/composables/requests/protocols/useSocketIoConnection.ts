import { onUnmounted, ref } from "vue";
import type { Tab } from "../../../types/app/tab";
import type {
  ConnectionStatus,
  ProtocolMessage,
  SocketIoClientVersion,
} from "../../../types/requests/protocol";

type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export function useSocketIoConnection(options: {
  getTab: () => Tab;
  getEnvironmentVariables: () => Record<string, string> | undefined;
}) {
  const socket = ref<WebSocket | null>(null);
  const status = ref<ConnectionStatus>("disconnected");
  const messages = ref<ProtocolMessage[]>([]);
  const emitEvent = ref(options.getTab().protocolConfig?.event || "chat message");
  const messageToSend = ref(
    options.getTab().protocolConfig?.message || "Hello from Carteiro!",
  );
  const clientVersion = ref<SocketIoClientVersion>(
    normalizeClientVersion(options.getTab().protocolConfig?.clientVersion),
  );

  function normalizeClientVersion(value: unknown): SocketIoClientVersion {
    return value === "v2" || value === "2"
      ? "v2"
      : value === "v3" || value === "3"
        ? "v3"
        : "v4";
  }

  function saveClientVersion(value: SocketIoClientVersion) {
    clientVersion.value = value;
    const tab = options.getTab();
    if (!tab.protocolConfig) tab.protocolConfig = {};
    tab.protocolConfig.clientVersion = value;
  }

  function resolveUrl(url: string): string {
    const envVariables = options.getEnvironmentVariables();
    if (!envVariables) return url;
    let resolved = url;
    for (const [key, val] of Object.entries(envVariables)) {
      resolved = resolved.split(`{{${key}}}`).join(val);
      resolved = resolved.split(`{{ ${key} }}`).join(val);
    }
    return resolved;
  }

  function buildSocketIoUrl(input: string): string {
    const url = new URL(input);
    if (url.protocol === "http:") {
      url.protocol = "ws:";
    } else if (url.protocol === "https:") {
      url.protocol = "wss:";
    } else if (url.protocol !== "ws:" && url.protocol !== "wss:") {
      throw new Error("Use an http(s):// or ws(s):// URL.");
    }

    if (!/\/socket\.io(?:\/|$)/i.test(url.pathname)) {
      url.pathname = `${url.pathname.replace(/\/$/, "")}/socket.io/`;
    } else if (!url.pathname.endsWith("/")) {
      url.pathname += "/";
    }

    url.searchParams.set("EIO", clientVersion.value === "v2" ? "3" : "4");
    url.searchParams.set("transport", "websocket");
    url.searchParams.delete("sid");
    return url.toString();
  }

  function connect() {
    if (status.value === "connected" || status.value === "connecting") {
      disconnect();
      return;
    }

    const inputUrl = resolveUrl(options.getTab().url.trim());
    if (!inputUrl) {
      addMessage("system", "Enter a Socket.IO server URL before connecting.");
      return;
    }

    let targetUrl: string;
    try {
      targetUrl = buildSocketIoUrl(inputUrl);
    } catch (error) {
      status.value = "error";
      addMessage(
        "system",
        `Invalid Socket.IO URL: ${error instanceof Error ? error.message : String(error)}`,
      );
      return;
    }

    status.value = "connecting";
    addMessage("system", `Connecting to Socket.IO server at ${targetUrl}...`);

    try {
      const activeSocket = new WebSocket(targetUrl);
      socket.value = activeSocket;

      activeSocket.onopen = () => {
        addMessage(
          "system",
          "WebSocket transport open; waiting for Engine.IO handshake.",
        );
      };

      activeSocket.onmessage = (event) => {
        if (typeof event.data !== "string") {
          addMessage(
            "in",
            event.data instanceof Blob
              ? `[Binary message: ${event.data.size} bytes]`
              : `[Binary message: ${event.data.byteLength} bytes]`,
          );
          return;
        }
        const raw = event.data;

        if (raw === "2") {
          activeSocket.send("3");
          return;
        }
        if (raw.startsWith("2")) {
          activeSocket.send(`3${raw.slice(1)}`);
          return;
        }
        if (raw.startsWith("3") || raw === "6") return;
        if (raw.startsWith("0")) {
          addMessage("system", `Engine.IO Handshake: ${raw}`);
          activeSocket.send("40");
          return;
        }
        if (raw.startsWith("40")) {
          status.value = "connected";
          addMessage("system", "Socket.IO Namespace connected.");
          return;
        }
        if (raw.startsWith("44")) {
          status.value = "error";
          addMessage("system", `Socket.IO namespace rejected: ${raw.slice(2)}`);
          activeSocket.close();
          return;
        }
        if (raw.startsWith("41")) {
          status.value = "disconnected";
          addMessage("system", "Socket.IO namespace disconnected.");
          activeSocket.close();
          return;
        }
        if (raw.startsWith("1")) {
          status.value = "disconnected";
          addMessage("system", "Engine.IO server closed the connection.");
          activeSocket.close();
          return;
        }

        if (raw.startsWith("42")) {
          try {
            const parsed: unknown = JSON.parse(raw.substring(2));
            if (!Array.isArray(parsed)) {
              addMessage("in", raw);
              return;
            }
            const eventName =
              typeof parsed[0] === "string" ? parsed[0] : undefined;
            const payload = parsed[1];
            const data =
              typeof payload === "object" && payload !== null
                ? JSON.stringify(payload, null, 2)
                : String(payload);
            addMessage("in", data, eventName);
          } catch {
            addMessage("in", raw);
          }
        } else {
          addMessage("in", raw);
        }
      };

      activeSocket.onerror = (error) => {
        console.error("Socket.IO error:", error);
        status.value = "error";
        addMessage(
          "system",
          `Socket.IO transport error with Engine.IO ${clientVersion.value === "v2" ? "3" : "4"}. Check the URL, server compatibility, and connection requirements.`,
        );
      };

      activeSocket.onclose = (event) => {
        const didNotConnect = status.value === "connecting";
        const failed = status.value === "error" || didNotConnect;
        status.value = failed ? "error" : "disconnected";

        if (didNotConnect) {
          addMessage(
            "system",
            `Socket.IO connection closed before namespace connection (Code: ${event.code}). Check that the server supports Engine.IO ${clientVersion.value === "v2" ? "3" : "4"}.`,
          );
        } else if (!failed) {
          addMessage("system", `Disconnected (Code: ${event.code})`);
        }
        socket.value = null;
      };
    } catch (error) {
      status.value = "error";
      addMessage(
        "system",
        `Connection failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  function disconnect() {
    if (socket.value) {
      socket.value.close();
      socket.value = null;
    }
    status.value = "disconnected";
  }

  function sendSocketIoMessage() {
    if (!socket.value || status.value !== "connected" || !messageToSend.value) {
      return;
    }

    const eventName = emitEvent.value.trim() || "message";
    let payload: JsonValue = messageToSend.value;
    try {
      payload = JSON.parse(messageToSend.value);
    } catch {
      // Treat as plain string.
    }

    const packet = `42${JSON.stringify([eventName, payload])}`;
    try {
      socket.value.send(packet);
      addMessage(
        "out",
        typeof payload === "object"
          ? JSON.stringify(payload, null, 2)
          : String(payload),
        eventName,
      );

      const tab = options.getTab();
      if (!tab.protocolConfig) tab.protocolConfig = {};
      tab.protocolConfig.event = emitEvent.value;
      tab.protocolConfig.message = messageToSend.value;
    } catch (error) {
      addMessage(
        "system",
        `Send error: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  function addMessage(
    direction: ProtocolMessage["direction"],
    data: string,
    topic?: string,
  ) {
    messages.value.unshift({
      id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      timestamp: Date.now(),
      direction,
      topic,
      data,
    });
  }

  function clearMessages() {
    messages.value = [];
  }

  function formatTime(timestamp: number) {
    return new Date(timestamp).toLocaleTimeString();
  }

  onUnmounted(disconnect);

  return {
    status,
    messages,
    emitEvent,
    messageToSend,
    clientVersion,
    saveClientVersion,
    connect,
    sendSocketIoMessage,
    clearMessages,
    formatTime,
  };
}
