<script setup lang="ts">
import { ref, watch, onUnmounted } from "vue";
import type { Tab } from "../../../types/app/tab";
import type { ProtocolMessage, ConnectionStatus } from "../../../types/requests/protocol";
import UrlInput from "../../common/UrlInput.vue";
import { useEnvironmentHighlighting } from "../../../composables/environments/useEnvironmentHighlighting";
import { useCodeEditorTheme } from "../../../composables/common/useCodeEditorTheme";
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
const { highlightEditor } = useEnvironmentHighlighting(() => props.envVariables);
const { editorTheme, prepareEditorTheme, editorAccessibility } = useCodeEditorTheme();

const ws = ref<WebSocket | null>(null);
const status = ref<ConnectionStatus>("disconnected");
const messages = ref<ProtocolMessage[]>([]);
const messageToSend = ref(props.tab.protocolConfig?.message || "");
const filterText = ref("");

watch(messageToSend, (message) => {
  props.tab.protocolConfig ??= {};
  props.tab.protocolConfig.message = message;
});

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

  const targetUrl = resolveUrl(props.tab.url.trim());
  if (!targetUrl) return;

  status.value = "connecting";
  addMessage("system", `Connecting to ${targetUrl}...`);

  try {
    const socket = new WebSocket(targetUrl);
    ws.value = socket;

    socket.onopen = () => {
      status.value = "connected";
      addMessage("system", "Connected successfully.");
    };

    socket.onmessage = (event) => {
      const data = typeof event.data === "string" ? event.data : JSON.stringify(event.data);
      addMessage("in", data);
    };

    socket.onerror = (err) => {
      console.error("WebSocket error:", err);
      status.value = "error";
      addMessage("system", "Connection error.");
    };

    socket.onclose = (event) => {
      status.value = "disconnected";
      addMessage("system", `Disconnected (Code: ${event.code}${event.reason ? `, ${event.reason}` : ""})`);
      ws.value = null;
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
  if (ws.value) {
    ws.value.close();
    ws.value = null;
  }
  status.value = "disconnected";
}

function sendMessage() {
  if (!ws.value || status.value !== "connected" || !messageToSend.value) return;

  const msg = messageToSend.value;
  try {
    ws.value.send(msg);
    addMessage("out", msg);
  } catch (err) {
    addMessage(
      "system",
      `Send error: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

function addMessage(direction: "in" | "out" | "system", data: string) {
  messages.value.unshift({
    id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    timestamp: Date.now(),
    direction,
    data,
  });
}

function clearMessages() {
  messages.value = [];
}

function formatTime(timestamp: number) {
  const d = new Date(timestamp);
  return d.toLocaleTimeString();
}

onUnmounted(() => {
  disconnect();
});
</script>

<template>
  <div class="protocol-panel">
    <div class="protocol-bar">
      <div class="protocol-badge ws">WS</div>
      <UrlInput
        v-model="tab.url"
        :variables="envVariables"
        placeholder="wss://echo.websocket.events or wss://ws.postman-echo.com/raw"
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

    <div class="protocol-body">
      <!-- Composer -->
      <div class="protocol-composer">
        <div class="composer-header">
          <span class="composer-title">Message payload</span>
          <button
            class="send-btn"
            :disabled="status !== 'connected' || !messageToSend.trim()"
            @click="sendMessage"
          >
            <PhPaperPlaneTilt :size="14" />
            <span>Send</span>
          </button>
        </div>
        <div class="composer-editor">
          <VueMonacoEditor
            @mount="highlightEditor"
            v-model:value="messageToSend"
            language="json"
            :theme="editorTheme"
            @before-mount="prepareEditorTheme"
            :options="{
              ...editorAccessibility,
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
            <span>Messages</span>
            <span class="message-count">({{ messages.length }})</span>
          </div>
          <div class="stream-actions">
            <input
              v-model="filterText"
              type="text"
              placeholder="Filter messages..."
              class="filter-input"
            />
            <button class="clear-btn" title="Clear messages" @click="clearMessages">
              <PhTrash :size="14" />
            </button>
          </div>
        </div>

        <div class="stream-list">
          <div v-if="messages.length === 0" class="stream-empty">
            No messages yet. Connect to a WebSocket endpoint to start listening.
          </div>
          <div
            v-for="msg in messages.filter(m => !filterText || m.data.toLowerCase().includes(filterText.toLowerCase()))"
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
                {{ msg.direction === 'in' ? 'RECEIVED' : msg.direction === 'out' ? 'SENT' : 'SYSTEM' }}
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

<style scoped src="../../../styles/requests/protocols/protocol-panel.css"></style>
