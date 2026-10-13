<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue";
import type { Tab } from "../../types/tab";
import type { ProtocolMessage, ConnectionStatus } from "../../types/protocol";
import UrlInput from "../common/UrlInput.vue";
import { VueMonacoEditor } from "@guolao/vue-monaco-editor";
import {
  PhPlugsConnected,
  PhPaperPlaneTilt,
  PhTrash,
  PhArrowDownLeft,
  PhArrowUpRight,
  PhInfo,
} from "@phosphor-icons/vue";

const props = defineProps<{
  tab: Tab;
  envVariables?: Record<string, string>;
}>();

const ws = ref<WebSocket | null>(null);
const status = ref<ConnectionStatus>("disconnected");
const messages = ref<ProtocolMessage[]>([]);
const emitEvent = ref(props.tab.protocolConfig?.event || "chat message");
const messageToSend = ref(props.tab.protocolConfig?.message || "Hello from Carteiro!");
const filterText = ref("");

function resolveUrl(url: string): string {
  if (!props.envVariables) return url;
  let resolved = url;
  for (const [key, val] of Object.entries(props.envVariables)) {
    resolved = resolved.split(`{{${key}}}`).join(val);
    resolved = resolved.split(`{{ ${key} }}`).join(val);
  }
  return resolved;
}

function connect() {
  if (status.value === "connected" || status.value === "connecting") {
    disconnect();
    return;
  }

  let targetUrl = resolveUrl(props.tab.url.trim());
  if (!targetUrl) return;

  // Normaliza URL para WebSocket do Socket.IO (EIO=4&transport=websocket)
  if (targetUrl.startsWith("http://")) {
    targetUrl = targetUrl.replace("http://", "ws://");
  } else if (targetUrl.startsWith("https://")) {
    targetUrl = targetUrl.replace("https://", "wss://");
  }

  if (!targetUrl.includes("/socket.io/")) {
    const delimiter = targetUrl.includes("?") ? "&" : "?";
    targetUrl = `${targetUrl.replace(/\/$/, "")}/socket.io/${delimiter}EIO=4&transport=websocket`;
  }

  status.value = "connecting";
  addMessage("system", `Connecting to Socket.IO server at ${targetUrl}...`);

  try {
    const socket = new WebSocket(targetUrl);
    ws.value = socket;

    socket.onopen = () => {
      status.value = "connected";
      addMessage("system", "Connected to Socket.IO server.");
    };

    socket.onmessage = (event) => {
      const raw = typeof event.data === "string" ? event.data : "";
      
      // Handle Engine.io ping/pong
      if (raw === "2") {
        socket.send("3"); // Pong
        return;
      }
      if (raw.startsWith("0")) {
        // Handshake packet
        addMessage("system", `Engine.IO Handshake: ${raw}`);
        socket.send("40"); // Connect to default namespace
        return;
      }
      if (raw.startsWith("40")) {
        addMessage("system", "Socket.IO Namespace connected.");
        return;
      }

      // Socket.IO message packet 42["event", data]
      if (raw.startsWith("42")) {
        try {
          const parsed = JSON.parse(raw.substring(2));
          const eventName = parsed[0];
          const payload = typeof parsed[1] === "object" ? JSON.stringify(parsed[1], null, 2) : String(parsed[1]);
          addMessage("in", payload, eventName);
        } catch {
          addMessage("in", raw);
        }
      } else {
        addMessage("in", raw);
      }
    };

    socket.onerror = (err) => {
      console.error("Socket.IO error:", err);
      status.value = "error";
      addMessage("system", "Connection error.");
    };

    socket.onclose = (event) => {
      status.value = "disconnected";
      addMessage("system", `Disconnected (Code: ${event.code})`);
      ws.value = null;
    };
  } catch (err: any) {
    status.value = "error";
    addMessage("system", `Connection failed: ${err?.message || err}`);
  }
}

function disconnect() {
  if (ws.value) {
    ws.value.close();
    ws.value = null;
  }
  status.value = "disconnected";
}

function sendSocketIoMessage() {
  if (!ws.value || status.value !== "connected" || !messageToSend.value) return;

  const eventName = emitEvent.value.trim() || "message";
  let payload: any = messageToSend.value;
  try {
    payload = JSON.parse(messageToSend.value);
  } catch {
    // Treat as plain string
  }

  const packet = `42${JSON.stringify([eventName, payload])}`;
  try {
    ws.value.send(packet);
    addMessage("out", typeof payload === "object" ? JSON.stringify(payload, null, 2) : String(payload), eventName);
    
    // Save config
    if (!props.tab.protocolConfig) props.tab.protocolConfig = {};
    props.tab.protocolConfig.event = emitEvent.value;
    props.tab.protocolConfig.message = messageToSend.value;
  } catch (err: any) {
    addMessage("system", `Send error: ${err?.message || err}`);
  }
}

function addMessage(direction: "in" | "out" | "system", data: string, topic?: string) {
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

onUnmounted(() => {
  disconnect();
});
</script>

<template>
  <div class="protocol-panel">
    <div class="protocol-bar">
      <div class="protocol-badge sio">SIO</div>
      <UrlInput
        v-model="tab.url"
        :variables="envVariables"
        placeholder="https://socketio-realtime-chat-2523447915c9.herokuapp.com or ws://localhost:3000"
        class="protocol-url-input"
        @enter="connect"
      />
      <button
        class="connect-btn"
        :class="{
          'is-connected': status === 'connected',
          'is-connecting': status === 'connecting',
        }"
        @click="connect"
      >
        <PhPlugsConnected :size="16" />
        <span>{{
          status === "connected"
            ? "Disconnect"
            : status === "connecting"
              ? "Connecting..."
              : "Connect"
        }}</span>
      </button>
    </div>

    <!-- Event bar -->
    <div class="protocol-sub-bar">
      <span>Event name:</span>
      <input
        v-model="emitEvent"
        type="text"
        placeholder="e.g. chat message"
        class="protocol-input"
        style="width: 200px;"
      />
    </div>

    <div class="protocol-body">
      <!-- Composer -->
      <div class="protocol-composer">
        <div class="composer-header">
          <span class="composer-title">Emit Event & Payload</span>
          <button
            class="send-btn"
            :disabled="status !== 'connected' || !messageToSend.trim()"
            @click="sendSocketIoMessage"
          >
            <PhPaperPlaneTilt :size="14" />
            <span>Emit</span>
          </button>
        </div>
        <div class="composer-editor">
          <VueMonacoEditor
            v-model:value="messageToSend"
            language="json"
            theme="vs-dark"
            :options="{
              minimap: { enabled: false },
              fontSize: 12,
              lineNumbers: 'on',
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 2,
            }"
          />
        </div>
      </div>

      <!-- Messages Stream -->
      <div class="protocol-stream">
        <div class="stream-header">
          <div class="stream-title">
            <span>Socket.IO Events</span>
            <span class="message-count">({{ messages.length }})</span>
          </div>
          <div class="stream-actions">
            <input
              v-model="filterText"
              type="text"
              placeholder="Filter events..."
              class="filter-input"
            />
            <button class="clear-btn" title="Clear events" @click="clearMessages">
              <PhTrash :size="14" />
            </button>
          </div>
        </div>

        <div class="stream-list">
          <div v-if="messages.length === 0" class="stream-empty">
            No events yet. Connect to a Socket.IO server to start listening.
          </div>
          <div
            v-for="msg in messages.filter(m => !filterText || m.data.toLowerCase().includes(filterText.toLowerCase()) || (m.topic && m.topic.toLowerCase().includes(filterText.toLowerCase())))"
            :key="msg.id"
            class="stream-item"
            :class="msg.direction"
          >
            <div class="stream-item-header">
              <span class="stream-icon">
                <PhArrowDownLeft v-if="msg.direction === 'in'" :size="13" />
                <PhArrowUpRight v-else-if="msg.direction === 'out'" :size="13" />
                <PhInfo v-else :size="13" />
              </span>
              <span class="stream-direction">
                {{ msg.topic ? `EVENT: ${msg.topic}` : msg.direction === 'in' ? 'RECEIVED' : msg.direction === 'out' ? 'SENT' : 'SYSTEM' }}
              </span>
              <span class="stream-time">{{ formatTime(msg.timestamp) }}</span>
            </div>
            <pre class="stream-item-data">{{ msg.data }}</pre>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
@import "../../styles/protocols/protocol-panel.css";
</style>
