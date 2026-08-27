<script setup lang="ts">
import { ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import RequestBar from "./components/RequestBar.vue";
import RequestPanel from "./components/RequestPanel.vue";
import ResponsePanel from "./components/ResponsePanel.vue";
import { useUrlSync } from "./composables/useUrlSync";
import type { HttpMethod, HttpResponsePayload, ParamItem } from "./types/http";

const method = ref<HttpMethod>("GET");
const { url, queryParams } = useUrlSync(
  "https://jsonplaceholder.typicode.com/todos/1?limit=5",
);

const reqBody = ref('{\n  "title": "teste"\n}');
const response = ref<HttpResponsePayload | null>(null);
const loading = ref(false);
const errorMsg = ref<string | null>(null);
// Adicione este estado para os headers
const headerParams = ref<ParamItem[]>([
  { id: "1", enabled: true, key: "Content-Type", value: "application/json" },
]);

async function handleSend() {
  loading.value = true;
  errorMsg.value = null;
  response.value = null;

  // Transforma os headers ativos em um objeto chave-valor
  const activeHeaders: Record<string, string> = {};
  headerParams.value.forEach((h) => {
    if (h.enabled && h.key.trim()) {
      activeHeaders[h.key.trim()] = h.value;
    }
  });

  try {
    const res = await invoke<HttpResponsePayload>("send_request", {
      request: {
        url: url.value,
        method: method.value,
        headers: activeHeaders, // <-- Passando os headers dinâmicos aqui
        body: ["POST", "PUT", "PATCH"].includes(method.value)
          ? reqBody.value
          : null,
      },
    });
    response.value = res;
  } catch (err: any) {
    errorMsg.value = String(err);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="app-layout">
    <header class="app-header">
      <span class="app-title">Carteiro ✉️</span>
    </header>

    <main class="main-content">
      <RequestBar
        v-model:method="method"
        v-model:url="url"
        :loading="loading"
        @send="handleSend"
      />

      <RequestPanel
        v-model:body="reqBody"
        v-model:queryParams="queryParams"
        v-model:headerParams="headerParams"
        :method="method"
      />

      <ResponsePanel :response="response" :error="errorMsg" />
    </main>
  </div>
</template>

<style>
/* Reset de estilos e padronização do Tema Dark */
:root {
  --bg-dark: #1e1e1e;
  --bg-card: #252526;
  --border-color: #3c3c3c;
  --text-main: #ffffff;
  --text-muted: #aaaaaa;
}

html,
body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  background-color: var(--bg-dark);
  color: var(--text-main);
  font-family:
    -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial,
    sans-serif;
  user-select: none;
  overflow: hidden;
}

#app {
  height: 100%;
}

.app-layout {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background-color: var(--bg-dark);
}

.app-header {
  padding: 10px 16px;
  background: var(--bg-card);
  border-bottom: 1px solid var(--border-color);
  display: flex;
  align-items: center;
}

.app-title {
  font-weight: 600;
  font-size: 14px;
  color: var(--text-main);
}

.main-content {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
  overflow-y: auto;
}

/* Customização e Reset Global para Abas (Tabs) */
.tabs {
  display: flex;
  gap: 4px;
  border-bottom: 1px solid var(--border-color);
  margin-bottom: 12px;
}

.tabs button {
  appearance: none;
  -webkit-appearance: none;
  background: transparent;
  border: none;
  outline: none;
  box-shadow: none;
  color: var(--text-muted);
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: all 0.2s ease;
  border-radius: 0;
}

.tabs button:hover {
  color: var(--text-main);
}

.tabs button.active {
  color: var(--text-main);
  border-bottom: 2px solid #0e639c;
  background: transparent;
}

.badge {
  background: #3c3c3c;
  color: #cccccc;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 10px;
  margin-left: 6px;
}
</style>
