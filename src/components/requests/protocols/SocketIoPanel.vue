<script setup lang="ts">
import { ref } from "vue";
import type { Tab } from "../../../types/app/tab";
import type { SocketIoClientVersion } from "../../../types/requests/protocol";
import UrlInput from "../../common/UrlInput.vue";
import { useEnvironmentHighlighting } from "../../../composables/environments/useEnvironmentHighlighting";
import { useCodeEditorTheme } from "../../../composables/common/useCodeEditorTheme";
import { useSocketIoConnection } from "../../../composables/requests/protocols/useSocketIoConnection";
import { VueMonacoEditor } from "@guolao/vue-monaco-editor";
import { useI18n } from "../../../i18n";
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

const { t } = useI18n();
const {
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
} = useSocketIoConnection({
  getTab: () => props.tab,
  getEnvironmentVariables: () => props.envVariables,
});
const filterText = ref("");
</script>

<template>
  <div class="protocol-panel">
    <div class="protocol-bar">
      <div class="protocol-badge sio">SIO</div>
      <label class="socketio-version-control">
        <span>{{ t("socketio.clientVersion") }}</span>
        <select
          :value="clientVersion"
          :aria-label="t('socketio.clientVersion')"
          :disabled="status === 'connected' || status === 'connecting'"
          @change="
            saveClientVersion(
              ($event.target as HTMLSelectElement)
                .value as SocketIoClientVersion,
            )
          "
        >
          <option value="v2">v2</option>
          <option value="v3">v3</option>
          <option value="v4">v4</option>
        </select>
      </label>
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

    <div class="protocol-sub-bar">
      <span>Event name:</span>
      <input
        v-model="emitEvent"
        type="text"
        placeholder="e.g. chat message"
        class="protocol-input socketio-event-input"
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

<style scoped src="../../../styles/requests/protocols/socket-io-panel.css"></style>
