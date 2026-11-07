<script setup lang="ts">
import { ref, onUnmounted } from "vue";
import type { Tab } from "../../../types/app/tab";
import type { ProtocolMessage, ConnectionStatus } from "../../../types/requests/protocol";
import UrlInput from "../../common/UrlInput.vue";
import {
  PhPlugsConnected,
  PhTrash,
  PhArrowDownLeft,
  PhInfo,
} from "@phosphor-icons/vue";

const props = defineProps<{
  tab: Tab;
  envVariables?: Record<string, string>;
}>();

const eventSource = ref<EventSource | null>(null);
const status = ref<ConnectionStatus>("disconnected");
const messages = ref<ProtocolMessage[]>([]);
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

  const targetUrl = resolveUrl(props.tab.url.trim());
  if (!targetUrl) return;

  status.value = "connecting";
  addMessage("system", `Connecting to EventStream at ${targetUrl}...`);

  try {
    const es = new EventSource(targetUrl);
    eventSource.value = es;

    es.onopen = () => {
      status.value = "connected";
      addMessage("system", "EventStream connected.");
    };

    es.onmessage = (event) => {
      addMessage("in", event.data, event.type !== "message" ? event.type : undefined);
    };

    es.onerror = (err) => {
      console.error("EventStream error:", err);
      if (es.readyState === EventSource.CLOSED) {
        status.value = "disconnected";
        addMessage("system", "Connection closed by server.");
      } else {
        status.value = "error";
        addMessage("system", "EventStream connection error / reconnecting...");
      }
    };
  } catch (err) {
    status.value = "error";
    addMessage(
      "system",
      `Connection failed: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

function disconnect() {
  if (eventSource.value) {
    eventSource.value.close();
    eventSource.value = null;
  }
  status.value = "disconnected";
  addMessage("system", "Disconnected.");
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
      <div class="protocol-badge sse">SSE</div>
      <UrlInput
        v-model="tab.url"
        :variables="envVariables"
        placeholder="https://express-eventsource.hieunguyen.dev/events"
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
      <!-- Events Stream (Full Width) -->
      <div class="protocol-stream eventstream-stream">
        <div class="stream-header">
          <div class="stream-title">
            <span>Server-Sent Events</span>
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
            No events received yet. Connect to an SSE / EventStream endpoint to start receiving stream events.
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
                <PhInfo v-else :size="13" />
              </span>
              <span class="stream-direction">
                {{ msg.direction === 'in' ? (msg.topic || 'EVENT') : 'SYSTEM' }}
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

<style scoped src="../../../styles/requests/protocols/event-stream-panel.css"></style>
