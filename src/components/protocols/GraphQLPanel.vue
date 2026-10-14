<script setup lang="ts">
import { ref } from "vue";
import type { Tab } from "../../types/tab";
import UrlInput from "../common/UrlInput.vue";
import { useEnvironmentHighlighting } from "../../composables/useEnvironmentHighlighting";
import { useCodeEditorTheme } from "../../composables/useCodeEditorTheme";
import { VueMonacoEditor } from "@guolao/vue-monaco-editor";
import {
  PhPaperPlaneTilt,
  PhClock,
  PhXCircle,
} from "@phosphor-icons/vue";

const props = defineProps<{
  tab: Tab;
  envVariables?: Record<string, string>;
}>();
const { highlightEditor } = useEnvironmentHighlighting(() => props.envVariables);
const { editorTheme, prepareEditorTheme } = useCodeEditorTheme();

const activeTab = ref<"query" | "variables" | "headers">("query");
const query = ref(
  props.tab.protocolConfig?.query ||
`query GetCountries {
  countries {
    code
    name
    emoji
    capital
    currency
  }
}`
);

const variables = ref(
  props.tab.protocolConfig?.variables || "{\n  \n}"
);

const headers = ref(
  props.tab.protocolConfig?.headers ||
  '{\n  "Content-Type": "application/json"\n}'
);

const responseData = ref<string>("");
const responseStatus = ref<number | null>(null);
const responseTime = ref<number | null>(null);
const responseSize = ref<string | null>(null);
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

async function executeQuery() {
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
    let parsedVariables = {};
    try {
      if (variables.value.trim()) {
        parsedVariables = JSON.parse(resolveVariables(variables.value));
      }
    } catch (e: any) {
      throw new Error(`Invalid JSON in Variables: ${e.message}`);
    }

    let parsedHeaders: Record<string, string> = {
      "Content-Type": "application/json",
      "Accept": "application/json",
    };
    try {
      if (headers.value.trim()) {
        const custom = JSON.parse(resolveVariables(headers.value));
        parsedHeaders = { ...parsedHeaders, ...custom };
      }
    } catch (e: any) {
      throw new Error(`Invalid JSON in Headers: ${e.message}`);
    }

    const payload = JSON.stringify({
      query: resolveVariables(query.value),
      variables: parsedVariables,
    });

    const res = await fetch(targetUrl, {
      method: "POST",
      headers: parsedHeaders,
      body: payload,
    });

    const duration = Math.round(performance.now() - startTime);
    responseTime.value = duration;
    responseStatus.value = res.status;

    const text = await res.text();
    responseSize.value = `${new Blob([text]).size} B`;

    try {
      const json = JSON.parse(text);
      responseData.value = JSON.stringify(json, null, 2);
    } catch {
      responseData.value = text;
    }

    // Persist in protocolConfig
    if (!props.tab.protocolConfig) props.tab.protocolConfig = {};
    props.tab.protocolConfig.query = query.value;
    props.tab.protocolConfig.variables = variables.value;
    props.tab.protocolConfig.headers = headers.value;

  } catch (err: any) {
    errorMsg.value = err?.message || "GraphQL request failed.";
    responseTime.value = Math.round(performance.now() - startTime);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="protocol-panel">
    <div class="protocol-bar">
      <div class="protocol-badge gql">GQL</div>
      <UrlInput
        v-model="tab.url"
        :variables="envVariables"
        placeholder="https://countries.trevorblades.com/ or https://rickandmortyapi.com/graphql"
        class="protocol-url-input"
        @enter="executeQuery"
      />
      <button
        class="send-btn"
        :disabled="loading || !tab.url.trim()"
        @click="executeQuery"
      >
        <PhPaperPlaneTilt :size="14" />
        <span>{{ loading ? "Querying..." : "Execute" }}</span>
      </button>
    </div>

    <div class="protocol-body">
      <!-- GraphQL Editor (Query / Variables / Headers) -->
      <div class="protocol-composer">
        <div class="composer-tabs">
          <button
            class="composer-tab-btn"
            :class="{ active: activeTab === 'query' }"
            @click="activeTab = 'query'"
          >
            Query
          </button>
          <button
            class="composer-tab-btn"
            :class="{ active: activeTab === 'variables' }"
            @click="activeTab = 'variables'"
          >
            Variables
          </button>
          <button
            class="composer-tab-btn"
            :class="{ active: activeTab === 'headers' }"
            @click="activeTab = 'headers'"
          >
            Headers
          </button>
        </div>

        <div class="composer-editor">
          <VueMonacoEditor
            v-if="activeTab === 'query'"
            v-model:value="query"
            @mount="highlightEditor"
            language="graphql"
            :theme="editorTheme"
            @before-mount="prepareEditorTheme"
            :options="{
              minimap: { enabled: false },
              fontSize: 12,
              lineNumbers: 'on',
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 2,
            }"
          />
          <VueMonacoEditor
            v-else-if="activeTab === 'variables'"
            v-model:value="variables"
            @mount="highlightEditor"
            language="json"
            :theme="editorTheme"
            @before-mount="prepareEditorTheme"
            :options="{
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
            v-model:value="headers"
            @mount="highlightEditor"
            language="json"
            :theme="editorTheme"
            @before-mount="prepareEditorTheme"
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

      <!-- GraphQL Response -->
      <div class="protocol-stream">
        <div class="stream-header">
          <div class="stream-title">
            <span>Response</span>
          </div>
          <div class="response-stats" v-if="responseStatus !== null || errorMsg">
            <span
              v-if="responseStatus !== null"
              class="status-pill"
              :class="{ success: responseStatus >= 200 && responseStatus < 300, error: responseStatus >= 400 }"
            >
              {{ responseStatus }}
            </span>
            <span v-if="responseTime !== null" class="stat-pill">
              <PhClock :size="12" /> {{ responseTime }} ms
            </span>
            <span v-if="responseSize" class="stat-pill">
              {{ responseSize }}
            </span>
          </div>
        </div>

        <div class="response-content">
          <div v-if="loading" class="stream-empty">
            Executing GraphQL query...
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
            Execute a query to see the GraphQL response here.
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
@import "../../styles/protocols/protocol-panel.css";

.composer-tabs {
  display: flex;
  background: var(--bg-card, #252526);
  border-bottom: 1px solid var(--border-color, #3c3c3c);
  padding: 0 4px;
}

.composer-tab-btn {
  background: transparent;
  border: none;
  color: var(--text-muted, #888);
  padding: 8px 14px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  border-bottom: 2px solid transparent;
}

.composer-tab-btn.active {
  color: var(--accent-color, #3b82f6);
  border-bottom-color: var(--accent-color, #3b82f6);
}

.response-content {
  flex: 1;
  min-height: 0;
  position: relative;
}

.response-stats {
  display: flex;
  align-items: center;
  gap: 8px;
}

.status-pill {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 3px;
  background: #333;
  color: #fff;
}
.status-pill.success { background: #2ecc71; color: #111; }
.status-pill.error { background: #e74c3c; color: #fff; }

.stat-pill {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--text-muted, #aaa);
}

.error-box {
  padding: 16px;
  margin: 12px;
  background: rgba(231, 76, 60, 0.1);
  border: 1px solid #e74c3c;
  border-radius: 4px;
  color: #e74c3c;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
</style>
