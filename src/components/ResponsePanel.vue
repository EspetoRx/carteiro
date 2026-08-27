<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { HttpResponsePayload } from "../types/http";

const props = defineProps<{
  response: HttpResponsePayload | null;
  error: string | null;
}>();

const activeTab = ref<"body" | "preview">("body");
const isCopied = ref(false);

// Estados para a funcionalidade de busca e navegação
const searchQuery = ref("");
const currentMatchIndex = ref(0);
const totalMatches = ref(0);
const previewFrame = ref<HTMLIFrameElement | null>(null);

const formattedBody = computed(() => {
  if (!props.response?.body) return "";
  try {
    const parsed = JSON.parse(props.response.body);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return props.response.body;
  }
});

// Realça os termos buscados no Body e conta as ocorrências
const highlightedBody = computed(() => {
  const text = formattedBody.value;
  if (!searchQuery.value.trim() || !text) {
    if (activeTab.value === "body") totalMatches.value = 0;
    return escapeHtml(text);
  }

  const query = searchQuery.value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(`(${query})`, "gi");

  let matchCount = 0;
  const escapedText = escapeHtml(text);

  const result = escapedText.replace(regex, (match) => {
    matchCount++;
    const activeClass =
      matchCount === currentMatchIndex.value
        ? "search-match active"
        : "search-match";
    return `<mark class="${activeClass}" data-index="${matchCount}">${match}</mark>`;
  });

  if (activeTab.value === "body") {
    totalMatches.value = matchCount;
    if (currentMatchIndex.value > matchCount) {
      currentMatchIndex.value = matchCount > 0 ? 1 : 0;
    } else if (matchCount > 0 && currentMatchIndex.value === 0) {
      currentMatchIndex.value = 1;
    }
  }

  return result;
});

function escapeHtml(str: string) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Injeta o highlight também no HTML do Preview
const previewSrcDoc = computed(() => {
  if (!props.response?.body) return "";
  let content = props.response.body;

  if (!content.trim().startsWith("<")) {
    content = `<html><head></head><body style="background:#1e1e1e;color:#d4d4d4;font-family:monospace;padding:12px;margin:0;"><pre>${content}</pre></body></html>`;
  }

  const query = searchQuery.value.trim();
  if (query) {
    const styleInjection = `
      <style>
        .preview-search-match {
          background-color: #613214 !important;
          color: #ffcc66 !important;
          border-radius: 2px;
          padding: 0 1px;
        }
        .preview-search-match.active {
          background-color: #f18c14 !important;
          color: #000000 !important;
          font-weight: bold;
        }
      </style>
    `;

    if (content.includes("</head>")) {
      content = content.replace("</head>", `${styleInjection}</head>`);
    } else {
      content = styleInjection + content;
    }

    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(?![^<]*>)(${escapedQuery})`, "gi");

    let matchCount = 0;
    content = content.replace(regex, (match) => {
      matchCount++;
      const activeClass =
        matchCount === currentMatchIndex.value
          ? "preview-search-match active"
          : "preview-search-match";
      return `<mark class="${activeClass}">${match}</mark>`;
    });

    if (activeTab.value === "preview") {
      totalMatches.value = matchCount;
      if (currentMatchIndex.value > matchCount) {
        currentMatchIndex.value = matchCount > 0 ? 1 : 0;
      } else if (matchCount > 0 && currentMatchIndex.value === 0) {
        currentMatchIndex.value = 1;
      }
    }
  } else {
    if (activeTab.value === "preview") totalMatches.value = 0;
  }

  const blob = new Blob([content], { type: "text/html;charset=utf-8" });
  return URL.createObjectURL(blob);
});

const nextMatch = () => {
  if (totalMatches.value === 0) return;
  currentMatchIndex.value =
    currentMatchIndex.value >= totalMatches.value
      ? 1
      : currentMatchIndex.value + 1;
  scrollToActiveMatch();
};

const prevMatch = () => {
  if (totalMatches.value === 0) return;
  currentMatchIndex.value =
    currentMatchIndex.value <= 1
      ? totalMatches.value
      : currentMatchIndex.value - 1;
  scrollToActiveMatch();
};

const scrollToActiveMatch = () => {
  setTimeout(() => {
    if (activeTab.value === "body") {
      const activeEl = document.querySelector(".search-match.active");
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    } else if (previewFrame.value && previewFrame.value.contentWindow) {
      try {
        const doc = previewFrame.value.contentWindow.document;
        const activeEl = doc.querySelector(".preview-search-match.active");
        if (activeEl) {
          activeEl.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      } catch (e) {
        console.warn("Erro ao rolar para o elemento no iframe", e);
      }
    }
  }, 50);
};

watch(searchQuery, () => {
  currentMatchIndex.value = searchQuery.value ? 1 : 0;
});

const copyToClipboard = async () => {
  if (!formattedBody.value) return;
  try {
    await navigator.clipboard.writeText(formattedBody.value);
    isCopied.value = true;
    setTimeout(() => {
      isCopied.value = false;
    }, 2000);
  } catch (err) {
    console.error("Falha ao copiar texto: ", err);
  }
};
</script>

<template>
  <div class="response-panel">
    <div class="response-header">
      <div class="header-left">
        <span class="title">Response</span>
        <div v-if="response" class="sub-tabs">
          <button
            :class="{ active: activeTab === 'body' }"
            @click="activeTab = 'body'"
          >
            Body
          </button>
          <button
            :class="{ active: activeTab === 'preview' }"
            @click="activeTab = 'preview'"
          >
            Preview
          </button>
        </div>
      </div>

      <div v-if="response" class="search-wrapper">
        <input
          type="text"
          v-model="searchQuery"
          placeholder="Search Response..."
          class="search-input"
          @keyup.enter="nextMatch"
        />
        <div v-if="searchQuery" class="search-controls">
          <span class="match-counter">
            {{
              totalMatches > 0 ? `${currentMatchIndex}/${totalMatches}` : "0/0"
            }}
          </span>
          <button class="nav-arrow" @click="prevMatch" title="Anterior">
            ▲
          </button>
          <button class="nav-arrow" @click="nextMatch" title="Próximo">
            ▼
          </button>
          <span class="clear-search" @click="searchQuery = ''">✕</span>
        </div>
      </div>

      <div v-if="response" class="metrics">
        <span
          :class="['status-badge', response.status < 400 ? 'success' : 'error']"
        >
          {{ response.status }} {{ response.status_text }}
        </span>
        <span class="time">{{ response.elapsed_ms }} ms</span>
        <button class="copy-btn" @click="copyToClipboard" title="Copy response">
          {{ isCopied ? "Copied! ✓" : "Copy 📋" }}
        </button>
      </div>
    </div>

    <div class="response-body">
      <div v-if="error" class="error-msg">{{ error }}</div>

      <pre
        v-else-if="response && activeTab === 'body'"
        v-html="highlightedBody"
      ></pre>

      <div
        v-else-if="response && activeTab === 'preview'"
        class="preview-container"
      >
        <div class="preview-warning">
          💡 <strong>Nota:</strong> O modo Preview renderiza o HTML retornado.
          Sites externos complexos bloqueiam iframes ou falham ao carregar
          assets externos.
        </div>
        <iframe
          ref="previewFrame"
          :src="previewSrcDoc"
          class="preview-iframe"
          sandbox="allow-scripts allow-same-origin"
        />
      </div>

      <div v-else class="empty-state">Click to send request</div>
    </div>
  </div>
</template>

<style scoped>
.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}
.sub-tabs {
  display: flex;
  gap: 4px;
}
.sub-tabs button {
  all: unset;
  font-size: 11px;
  color: #888;
  padding: 2px 8px;
  cursor: pointer;
  border-radius: 3px;
}
.sub-tabs button:hover {
  color: #fff;
}
.sub-tabs button.active {
  background: #3c3c3c;
  color: #fff;
}
.search-wrapper {
  position: relative;
  display: flex;
  align-items: center;
}
.search-input {
  background: #1e1e1e;
  border: 1px solid #3c3c3c;
  border-radius: 4px;
  color: #d4d4d4;
  font-size: 11px;
  padding: 4px 65px 4px 8px;
  outline: none;
  width: 180px;
  transition:
    width 0.2s ease,
    border-color 0.2s ease;
}
.search-input:focus {
  width: 230px;
  border-color: #007acc;
}
.search-controls {
  position: absolute;
  right: 6px;
  display: flex;
  align-items: center;
  gap: 4px;
}
.match-counter {
  font-size: 10px;
  color: #888;
  min-width: 24px;
  text-align: right;
}
.nav-arrow {
  all: unset;
  font-size: 9px;
  color: #aaa;
  cursor: pointer;
  padding: 1px 3px;
  border-radius: 2px;
}
.nav-arrow:hover {
  background: #3c3c3c;
  color: #fff;
}
.clear-search {
  color: #888;
  font-size: 10px;
  cursor: pointer;
  margin-left: 2px;
}
.clear-search:hover {
  color: #fff;
}
:deep(.search-match) {
  background-color: #613214;
  color: #ffcc66;
  border-radius: 2px;
  padding: 0 1px;
}
:deep(.search-match.active) {
  background-color: #f18c14;
  color: #000000;
  font-weight: bold;
}
.preview-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  gap: 8px;
}
.preview-warning {
  background: #2d2d2d;
  border: 1px solid #3c3c3c;
  color: #cccccc;
  font-size: 11px;
  padding: 8px 12px;
  border-radius: 4px;
  line-height: 1.4;
}
.preview-iframe {
  width: 100%;
  flex: 1;
  border: none;
  background: #ffffff;
  border-radius: 4px;
  min-height: 220px;
}
.response-panel {
  background: #252526;
  border: 1px solid #3c3c3c;
  border-radius: 6px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.response-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: #1e1e1e;
  border-bottom: 1px solid #3c3c3c;
}
.title {
  font-family:
    -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-weight: 600;
  font-size: 12px;
  color: #ccc;
  text-transform: uppercase;
}
.metrics {
  display: flex;
  gap: 10px;
  align-items: center;
}
.status-badge {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: bold;
}
.status-badge.success {
  background: #2e7d32;
  color: #fff;
}
.status-badge.error {
  background: #c62828;
  color: #fff;
}
.time {
  font-size: 12px;
  color: #888;
}
.response-body {
  padding: 12px;
  min-height: 200px;
  max-height: 450px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}
pre {
  margin: 0;
  font-family: monospace;
  color: #ce9178;
  font-size: 13px;
  white-space: pre-wrap;
}
.empty-state {
  color: #666;
  font-size: 13px;
  text-align: center;
  margin-top: 40px;
}
.error-msg {
  color: #f48771;
  font-family: monospace;
}
.copy-btn {
  all: unset;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  background-color: #2d2d2d;
  border: 1px solid #3c3c3c;
  border-radius: 4px;
  color: #cccccc;
  cursor: pointer;
  font-size: 11px;
  padding: 4px 8px;
  transition: all 0.2s ease;
}
.copy-btn:hover {
  background-color: #3c3c3c;
  color: #ffffff;
  border-color: #555555;
}
</style>
