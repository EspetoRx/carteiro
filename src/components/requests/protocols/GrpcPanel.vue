<script setup lang="ts">
import { ref } from "vue";
import type { Tab } from "../../../types/app/tab";
import UrlInput from "../../common/UrlInput.vue";
import { useEnvironmentHighlighting } from "../../../composables/environments/useEnvironmentHighlighting";
import { useCodeEditorTheme } from "../../../composables/common/useCodeEditorTheme";
import { VueMonacoEditor } from "@guolao/vue-monaco-editor";
import {
  PhPaperPlaneTilt,
  PhClock,
  PhXCircle,
} from "@phosphor-icons/vue";

type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

const props = defineProps<{
  tab: Tab;
  envVariables?: Record<string, string>;
}>();
const { highlightEditor } = useEnvironmentHighlighting(() => props.envVariables);
const { editorTheme, prepareEditorTheme, editorAccessibility } = useCodeEditorTheme();

const serviceMethod = ref(
  props.tab.protocolConfig?.serviceMethod || "grpc.health.v1.Health/Check"
);

const protoDefinition = ref(
  props.tab.protocolConfig?.protoDefinition ||
`syntax = "proto3";

package grpc.health.v1;

message HealthCheckRequest {
  string service = 1;
}

message HealthCheckResponse {
  enum ServingStatus {
    UNKNOWN = 0;
    SERVING = 1;
    NOT_SERVING = 2;
  }
  ServingStatus status = 1;
}

service Health {
  rpc Check(HealthCheckRequest) returns (HealthCheckResponse);
}`
);

const requestMessage = ref(
  props.tab.protocolConfig?.requestMessage || '{\n  "service": ""\n}'
);

const activeEditorTab = ref<"request" | "proto">("request");
const responseData = ref<string>("");
const responseStatus = ref<number | null>(null);
const responseTime = ref<number | null>(null);
const loading = ref(false);
const errorMsg = ref<string | null>(null);

function resolveVariables(text: string): string {
  if (!props.envVariables) return text;
  let resolved = text;
  for (const [key, val] of Object.entries(props.envVariables)) {
    resolved = resolved.split(`{{${key}}}`).join(val);
    resolved = resolved.split(`{{ ${key} }}`).join(val);
  }
  return resolved;
}

async function executeGrpcCall() {
  const rawUrl = props.tab.url.trim();
  if (!rawUrl) return;

  const targetUrl = resolveVariables(rawUrl);
  loading.value = true;
  errorMsg.value = null;
  responseData.value = "";
  responseStatus.value = null;
  responseTime.value = null;

  const startTime = performance.now();

  try {
    // Normalização gRPC-Web HTTP/JSON endpoint
    let callUrl = targetUrl;
    if (!callUrl.startsWith("http://") && !callUrl.startsWith("https://")) {
      callUrl = `https://${callUrl}`;
    }

    const sm = serviceMethod.value.trim().replace(/^\//, "");
    if (!callUrl.endsWith(`/${sm}`)) {
      callUrl = `${callUrl.replace(/\/$/, "")}/${sm}`;
    }

    let parsedBody: JsonValue = {};
    try {
      parsedBody = JSON.parse(resolveVariables(requestMessage.value));
    } catch (e) {
      throw new Error(
        `Invalid JSON in Request Message: ${e instanceof Error ? e.message : String(e)}`,
      );
    }

    const res = await fetch(callUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-User-Agent": "grpc-web-javascript/0.1",
      },
      body: JSON.stringify(parsedBody),
    });

    responseStatus.value = res.status;
    const duration = Math.round(performance.now() - startTime);
    responseTime.value = duration;

    const text = await res.text();
    try {
      const json = JSON.parse(text);
      responseData.value = JSON.stringify(json, null, 2);
    } catch {
      responseData.value = text;
    }

    // Persist in protocolConfig
    if (!props.tab.protocolConfig) props.tab.protocolConfig = {};
    props.tab.protocolConfig.serviceMethod = serviceMethod.value;
    props.tab.protocolConfig.protoDefinition = protoDefinition.value;
    props.tab.protocolConfig.requestMessage = requestMessage.value;

  } catch (err) {
    errorMsg.value =
      err instanceof Error ? err.message : "gRPC request failed.";
    responseTime.value = Math.round(performance.now() - startTime);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="protocol-panel">
    <div class="protocol-bar">
      <div class="protocol-badge grpc">gRPC</div>
      <UrlInput
        v-model="tab.url"
        :variables="envVariables"
        placeholder="https://grpcb.in:9001 or https://demo.connectrpc.com"
        class="protocol-url-input"
        @enter="executeGrpcCall"
      />
      <button
        class="send-btn"
        :disabled="loading || !tab.url.trim()"
        @click="executeGrpcCall"
      >
        <PhPaperPlaneTilt :size="14" />
        <span>{{ loading ? "Calling..." : "Invoke RPC" }}</span>
      </button>
    </div>

    <!-- Service / Method bar -->
    <div class="protocol-sub-bar">
      <span>Service / Method:</span>
      <input
        v-model="serviceMethod"
        type="text"
        placeholder="e.g. grpc.health.v1.Health/Check"
        class="protocol-input grpc-service-input"
      />
    </div>

    <div class="protocol-body">
      <!-- Composer (Request / Proto) -->
      <div class="protocol-composer">
        <div class="composer-tabs">
          <button
            class="composer-tab-btn"
            :class="{ active: activeEditorTab === 'request' }"
            @click="activeEditorTab = 'request'"
          >
            Request Message (JSON)
          </button>
          <button
            class="composer-tab-btn"
            :class="{ active: activeEditorTab === 'proto' }"
            @click="activeEditorTab = 'proto'"
          >
            Proto Definition
          </button>
        </div>

        <div class="composer-editor">
          <VueMonacoEditor
            v-if="activeEditorTab === 'request'"
            v-model:value="requestMessage"
            @mount="highlightEditor"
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
          <VueMonacoEditor
            v-else
            v-model:value="protoDefinition"
            @mount="highlightEditor"
            language="proto"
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

      <!-- Response / Output -->
      <div class="protocol-stream">
        <div class="stream-header">
          <div class="stream-title">
            <span>gRPC Response</span>
          </div>
          <div class="response-stats" v-if="responseStatus !== null || errorMsg">
            <span
              v-if="responseStatus !== null"
              class="status-pill"
              :class="{ success: responseStatus >= 200 && responseStatus < 300, error: responseStatus >= 400 }"
            >
              {{ responseStatus === 200 ? 'OK (0)' : `HTTP ${responseStatus}` }}
            </span>
            <span v-if="responseTime !== null" class="stat-pill">
              <PhClock :size="12" /> {{ responseTime }} ms
            </span>
          </div>
        </div>

        <div class="response-content">
          <div v-if="loading" class="stream-empty">
            Invoking gRPC procedure...
          </div>
          <div v-else-if="errorMsg" class="error-box">
            <PhXCircle :size="18" />
            <span>{{ errorMsg }}</span>
          </div>
          <VueMonacoEditor
            v-else-if="responseData"
            :value="responseData"
            language="json"
            :theme="editorTheme"
            @before-mount="prepareEditorTheme"
            :options="{
              ...editorAccessibility,
              readOnly: true,
              minimap: { enabled: false },
              fontSize: 12,
              lineNumbers: 'on',
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 2,
            }"
          />
          <div v-else class="stream-empty">
            Invoke the RPC method to see the structured response here.
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped src="../../../styles/requests/protocols/grpc-panel.css"></style>
