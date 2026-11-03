<script setup lang="ts">
import { ref, onUnmounted } from "vue";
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
const topic = ref(props.tab.protocolConfig?.topic || "carteiro/test/topic");
const payloadToSend = ref(props.tab.protocolConfig?.payload || '{\n  "greeting": "Hello MQTT via Carteiro!"\n}');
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

// Minimal MQTT 3.1.1 packet parser & builder over WebSocket (binary subprotocol 'mqtt')
function connect() {
  if (status.value === "connected" || status.value === "connecting") {
    disconnect();
    return;
  }

  const targetUrl = resolveUrl(props.tab.url.trim());
  if (!targetUrl) return;

  status.value = "connecting";
  addMessage("system", `Connecting to MQTT Broker at ${targetUrl}...`);

  try {
    const socket = new WebSocket(targetUrl, ["mqtt"]);
    socket.binaryType = "arraybuffer";
    ws.value = socket;

    socket.onopen = () => {
      // Send MQTT CONNECT Packet
      const clientId = `carteiro_${Math.random().toString(36).substring(2, 8)}`;
      const connectPacket = buildMqttConnectPacket(clientId);
      socket.send(connectPacket);
      addMessage("system", `Connected to WebSocket bridge. Sending MQTT CONNECT (clientId: ${clientId})...`);
    };

    socket.onmessage = (event) => {
      if (event.data instanceof ArrayBuffer) {
        handleMqttIncoming(new Uint8Array(event.data));
      } else if (typeof event.data === "string") {
        addMessage("in", event.data);
      }
    };

    socket.onerror = (err) => {
      console.error("MQTT WebSocket error:", err);
      status.value = "error";
      addMessage("system", "MQTT WebSocket connection error.");
    };

    socket.onclose = (event) => {
      status.value = "disconnected";
      addMessage("system", `MQTT disconnected (Code: ${event.code})`);
      ws.value = null;
    };
  } catch (err) {
    status.value = "error";
    addMessage(
      "system",
      `MQTT connection failed: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

function disconnect() {
  if (ws.value) {
    try {
      // Send DISCONNECT packet: 0xE0, 0x00
      ws.value.send(new Uint8Array([0xe0, 0x00]));
      ws.value.close();
    } catch {}
    ws.value = null;
  }
  status.value = "disconnected";
}

function handleMqttIncoming(data: Uint8Array) {
  if (data.length < 2) return;
  const packetType = data[0] >> 4;

  switch (packetType) {
    case 2: // CONNACK
      status.value = "connected";
      addMessage("system", "MQTT CONNACK received (Connection accepted).");
      // Auto subscribe to topic
      if (topic.value.trim()) {
        subscribeTopic(topic.value.trim());
      }
      break;

    case 3: { // PUBLISH
      try {
        let idx = 1;
        // Remaining length decoding
        let multiplier = 1;
        let remLen = 0;
        let digit = 0;
        do {
          digit = data[idx++];
          remLen += (digit & 127) * multiplier;
          multiplier *= 128;
        } while ((digit & 128) !== 0 && idx < data.length);

        const topicLen = (data[idx] << 8) | data[idx + 1];
        idx += 2;
        const topicBytes = data.slice(idx, idx + topicLen);
        const incomingTopic = new TextDecoder().decode(topicBytes);
        idx += topicLen;

        const payloadBytes = data.slice(idx);
        const payloadText = new TextDecoder().decode(payloadBytes);
        addMessage("in", payloadText, incomingTopic);
      } catch {
        addMessage("in", `[Raw PUBLISH: ${data.length} bytes]`);
      }
      break;
    }

    case 9: // SUBACK
      addMessage("system", `MQTT SUBACK received for topic: ${topic.value}`);
      break;

    case 13: // PINGRESP
      break;

    default:
      addMessage("system", `MQTT packet received (Type ${packetType}, length ${data.length})`);
  }
}

function subscribeTopic(subTopic: string) {
  if (!ws.value || status.value !== "connected") return;
  const topicBytes = new TextEncoder().encode(subTopic);
  const packetId = 1;
  const remLen = 2 + 2 + topicBytes.length + 1; // packetId (2) + topic length (2) + topic + qos (1)

  const packet = new Uint8Array(2 + remLen);
  packet[0] = 0x82; // SUBSCRIBE with QoS 1
  packet[1] = remLen;
  packet[2] = (packetId >> 8) & 0xff;
  packet[3] = packetId & 0xff;
  packet[4] = (topicBytes.length >> 8) & 0xff;
  packet[5] = topicBytes.length & 0xff;
  packet.set(topicBytes, 6);
  packet[6 + topicBytes.length] = 0; // Requested QoS 0

  ws.value.send(packet);
  addMessage("system", `Subscribing to topic: ${subTopic}...`);
}

function publishMessage() {
  if (!ws.value || status.value !== "connected" || !payloadToSend.value) return;

  const pubTopic = topic.value.trim() || "carteiro/test/topic";
  const topicBytes = new TextEncoder().encode(pubTopic);
  const payloadBytes = new TextEncoder().encode(payloadToSend.value);

  // QoS 0 PUBLISH: 0x30, remLen, topicLen (2), topic, payload
  const remLen = 2 + topicBytes.length + payloadBytes.length;
  const packet = new Uint8Array(2 + remLen);
  packet[0] = 0x30;
  packet[1] = remLen;
  packet[2] = (topicBytes.length >> 8) & 0xff;
  packet[3] = topicBytes.length & 0xff;
  packet.set(topicBytes, 4);
  packet.set(payloadBytes, 4 + topicBytes.length);

  ws.value.send(packet);
  addMessage("out", payloadToSend.value, pubTopic);

  if (!props.tab.protocolConfig) props.tab.protocolConfig = {};
  props.tab.protocolConfig.topic = pubTopic;
  props.tab.protocolConfig.payload = payloadToSend.value;
}

function buildMqttConnectPacket(clientId: string): Uint8Array<ArrayBuffer> {
  const protocolName = new TextEncoder().encode("MQTT");
  const clientBytes = new TextEncoder().encode(clientId);

  const varHeaderLen = 10; // "MQTT" (4) + len(2) + level(1) + flags(1) + keepAlive(2)
  const payloadLen = 2 + clientBytes.length;
  const remLen = varHeaderLen + payloadLen;

  const packet = new Uint8Array(2 + remLen);
  packet[0] = 0x10; // CONNECT
  packet[1] = remLen;

  let idx = 2;
  packet[idx++] = 0x00;
  packet[idx++] = 0x04;
  packet.set(protocolName, idx);
  idx += 4;
  packet[idx++] = 0x04; // Protocol level 4 (MQTT 3.1.1)
  packet[idx++] = 0x02; // Clean session flag
  packet[idx++] = 0x00; // Keep alive MSB
  packet[idx++] = 0x3c; // Keep alive 60 seconds

  // Payload: Client ID
  packet[idx++] = (clientBytes.length >> 8) & 0xff;
  packet[idx++] = clientBytes.length & 0xff;
  packet.set(clientBytes, idx);

  return packet;
}

function addMessage(direction: "in" | "out" | "system", data: string, top?: string) {
  messages.value.unshift({
    id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    timestamp: Date.now(),
    direction,
    topic: top,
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
      <div class="protocol-badge mqtt">MQTT</div>
      <UrlInput
        v-model="tab.url"
        :variables="envVariables"
        placeholder="wss://broker.emqx.io:8084/mqtt or wss://broker.hivemq.com:8884/mqtt"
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

    <!-- Topic bar -->
    <div class="protocol-sub-bar">
      <span>Topic:</span>
      <input
        v-model="topic"
        type="text"
        placeholder="e.g. carteiro/test/topic"
        class="protocol-input mqtt-client-id-input"
      />
      <button
        v-if="status === 'connected'"
        class="action-btn mqtt-clear-button"
        @click="subscribeTopic(topic.trim())"
      >
        Subscribe
      </button>
    </div>

    <div class="protocol-body">
      <!-- Composer -->
      <div class="protocol-composer">
        <div class="composer-header">
          <span class="composer-title">Publish Payload</span>
          <button
            class="send-btn"
            :disabled="status !== 'connected' || !payloadToSend.trim()"
            @click="publishMessage"
          >
            <PhPaperPlaneTilt :size="14" />
            <span>Publish</span>
          </button>
        </div>
        <div class="composer-editor">
          <VueMonacoEditor
            @mount="highlightEditor"
            v-model:value="payloadToSend"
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
            <span>MQTT Messages</span>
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
            No MQTT messages yet. Connect to a broker and publish or subscribe to see messages.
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
                {{ msg.topic ? `TOPIC: ${msg.topic}` : msg.direction === 'in' ? 'RECEIVED' : msg.direction === 'out' ? 'SENT' : 'SYSTEM' }}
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

<style scoped src="../../../styles/requests/protocols/mqtt-panel.css"></style>
