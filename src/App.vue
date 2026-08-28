<script setup lang="ts">
import { ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { save, open } from "@tauri-apps/plugin-dialog";
import { writeTextFile, readTextFile } from "@tauri-apps/plugin-fs";

import AppHeader from "./components/AppHeader.vue";
import TabBar from "./components/TabBar.vue";
import RequestBar from "./components/RequestBar.vue";
import RequestPanel from "./components/RequestPanel.vue";
import ResponsePanel from "./components/ResponsePanel.vue";
import ExportSidebar from "./components/ExportSidebar.vue";

import { useTabs } from "./composables/useTabs";
import type { HttpResponsePayload } from "./types/http";

const { tabs, activeTabId, activeTab, addNewTab, closeTab, getTabLabel } =
  useTabs();

// Controle da Sidebar Lateral
const isSidebarOpen = ref(false);

function toggleSidebar() {
  isSidebarOpen.value = !isSidebarOpen.value;
}

async function handleSend() {
  const current = activeTab.value;
  current.loading = true;
  current.errorMsg = null;
  current.response = null;

  const activeHeaders: Record<string, string> = {};
  current.headerParams.forEach((h) => {
    if (h.enabled && h.key.trim()) {
      activeHeaders[h.key.trim()] = h.value;
    }
  });

  try {
    const res = await invoke<HttpResponsePayload>("send_request", {
      request: {
        url: current.url,
        method: current.method,
        headers: activeHeaders,
        body: ["POST", "PUT", "PATCH"].includes(current.method)
          ? current.reqBody
          : null,
      },
    });
    current.response = res;
  } catch (err: any) {
    current.errorMsg = String(err);
  } finally {
    current.loading = false;
  }
}

async function handleSaveRequest() {
  const current = activeTab.value;
  const requestPayload = {
    version: "1.0",
    savedAt: new Date().toISOString(),
    request: {
      method: current.method,
      url: current.url,
      queryParams: current.queryParams,
      headerParams: current.headerParams,
      auth: current.auth,
      body: current.reqBody,
    },
  };

  const jsonData = JSON.stringify(requestPayload, null, 2);

  let parsedHost = "request";
  try {
    if (current.url) {
      const formattedUrl =
        current.url.startsWith("http://") || current.url.startsWith("https://")
          ? current.url
          : `http://${current.url}`;
      parsedHost =
        new URL(formattedUrl).hostname.replace(/\./g, "_") || "request";
    }
  } catch {
    parsedHost = "request";
  }

  const defaultFileName = `${current.method.toLowerCase()}_${parsedHost}.json`;

  try {
    const filePath = await save({
      defaultPath: defaultFileName,
      filters: [{ name: "JSON", extensions: ["json"] }],
    });

    if (filePath) {
      await writeTextFile(filePath, jsonData);
    }
  } catch (err: any) {
    alert(`Erro ao salvar arquivo: ${err?.message || String(err)}`);
  }
}

async function triggerOpenFile() {
  try {
    const selectedPath = await open({
      multiple: false,
      filters: [{ name: "JSON", extensions: ["json"] }],
    });

    if (selectedPath) {
      const filePathStr = selectedPath as string;
      const content = await readTextFile(filePathStr);
      const parsed = JSON.parse(content);

      if (parsed?.request) {
        const req = parsed.request;
        const fileName =
          filePathStr
            .split(/[/\\]/)
            .pop()
            ?.replace(/\.json$/i, "") || "Requisição";

        addNewTab({
          name: fileName,
          method: req.method || "GET",
          url: req.url || "",
          queryParams: req.queryParams || [],
          headerParams: req.headerParams || [],
          auth: req.auth || { type: "none" },
          reqBody: typeof req.body === "string" ? req.body : "",
        });
      }
    }
  } catch (err: any) {
    alert(`Erro ao abrir arquivo: ${err?.message || String(err)}`);
  }
}
</script>

<template>
  <div class="app-layout">
    <AppHeader @open="triggerOpenFile" @save="handleSaveRequest" />

    <TabBar
      :tabs="tabs"
      :active-tab-id="activeTabId"
      :get-tab-label="getTabLabel"
      :is-sidebar-open="isSidebarOpen"
      @select="activeTabId = $event"
      @close="closeTab"
      @add="addNewTab()"
      @toggle-sidebar="toggleSidebar"
    />

    <div class="workspace-wrapper">
      <main class="main-content">
        <RequestBar
          v-model:method="activeTab.method"
          v-model:url="activeTab.url"
          :loading="activeTab.loading"
          @send="handleSend"
        />

        <RequestPanel
          v-model:body="activeTab.reqBody"
          v-model:queryParams="activeTab.queryParams"
          v-model:headerParams="activeTab.headerParams"
          v-model:auth="activeTab.auth"
          :method="activeTab.method"
        />

        <ResponsePanel
          :response="activeTab.response"
          :error="activeTab.errorMsg"
        />
      </main>

      <!-- Sidebar com animação CSS suave -->
      <ExportSidebar
        :tab="activeTab"
        :is-open="isSidebarOpen"
        @close="isSidebarOpen = false"
      />
    </div>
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

.workspace-wrapper {
  display: flex;
  flex: 1;
  overflow: hidden;
}

.main-content {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
  min-width: 0; /* Permite reflow suave e responsivo dos inputs e editores ao deslizar a sidebar */
  overflow-y: auto;
}

/* Estilos globais para abas de subpainéis (Params, Headers, Body, Auth) */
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
