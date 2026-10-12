<script setup lang="ts">
import {
  computed,
  ref,
  watch,
  nextTick,
  onMounted,
  onUnmounted,
} from "vue";
import type { HttpResponsePayload } from "../../types/http";
import type {
  PostRequestScriptResult,
  TestRunResult,
} from "../../types/tests";
import { useI18n } from "../../i18n";
import {
  downloadResponseFile,
  isHtmlResponse,
  isBinaryResponse,
  isPreviewableBinary,
  responseBytes,
  responseFileName,
  responseMimeType,
} from "../../utils/responseFiles";
import {
  PhArrowDown,
  PhArrowUp,
  PhCheck,
  PhClipboard,
  PhMagnifyingGlass,
  PhDownloadSimple,
  PhX,
} from "@phosphor-icons/vue";

const props = defineProps<{
  response: HttpResponsePayload | null;
  error: string | null;
  testResult: TestRunResult | null;
  postRequestResult: PostRequestScriptResult | null;
}>();
const { t } = useI18n();

const activeTab = ref<
  "body" | "preview" | "headers" | "tests" | "script-output"
>("body");
const isCopied = ref(false);
const responseHeaders = computed(() =>
  Object.entries(props.response?.headers ?? {}),
);

// Estados para a funcionalidade de busca e navegação
const searchQuery = ref("");
const currentMatchIndex = ref(0);
const totalMatches = ref(0);
const previewFrame = ref<HTMLIFrameElement | null>(null);
const binaryPreviewUrl = ref("");
const themeRevision = ref(0);
let themeObserver: MutationObserver | undefined;
const binaryMimeType = computed(() =>
  props.response ? responseMimeType(props.response) : "",
);
const responseIsBinary = computed(() =>
  props.response ? isBinaryResponse(props.response) : false,
);
const binaryCanPreview = computed(() =>
  props.response ? isPreviewableBinary(props.response) : false,
);
const htmlCanPreview = computed(() =>
  props.response ? isHtmlResponse(props.response) : false,
);

watch(
  () => props.response,
  (response) => {
    if (binaryPreviewUrl.value) URL.revokeObjectURL(binaryPreviewUrl.value);
    binaryPreviewUrl.value = "";
    activeTab.value = "body";
    if (!response || !isPreviewableBinary(response)) return;

    binaryPreviewUrl.value = URL.createObjectURL(
      new Blob([responseBytes(response)], {
        type: responseMimeType(response),
      }),
    );
  },
  { immediate: true },
);

onMounted(() => {
  themeObserver = new MutationObserver(() => {
    themeRevision.value++;
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme-name"],
  });
});

onUnmounted(() => {
  themeObserver?.disconnect();
  if (binaryPreviewUrl.value) URL.revokeObjectURL(binaryPreviewUrl.value);
});

function responseSizeLabel(response: HttpResponsePayload) {
  const size =
    response.body_size ?? response.body_base64?.length ?? response.body.length;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(2)} MB`;
}

async function downloadCurrentResponse() {
  if (!props.response) return;
  try {
    await downloadResponseFile(props.response, "response");
  } catch (error) {
    console.error("Unable to download response:", error);
    alert("Não foi possível baixar o arquivo da resposta.");
  }
}

// Estado do Dropdown de Busca
const isSearchOpen = ref(false);
const searchInputRef = ref<HTMLInputElement | null>(null);

const toggleSearch = () => {
  isSearchOpen.value = !isSearchOpen.value;
  if (isSearchOpen.value) {
    nextTick(() => {
      searchInputRef.value?.focus();
    });
  }
};

const formattedBody = computed(() => {
  if (!props.response?.body) return "";
  try {
    const parsed = JSON.parse(props.response.body);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return props.response.body;
  }
});

const formattedBodyLines = computed(() => {
  const lines = formattedBody.value.split(/\r?\n/);

  while (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop();
  }

  return lines;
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
  if (!props.response) return "";
  if (responseIsBinary.value && !htmlCanPreview.value) return "";
  let content = responseIsBinary.value
    ? new TextDecoder().decode(responseBytes(props.response))
    : props.response.body;
  if (!content) return "";
  void themeRevision.value;
  const themeStyles = getComputedStyle(document.documentElement);
  const previewBackground =
    themeStyles.getPropertyValue("--bg-input").trim() || "#ffffff";
  const previewColor =
    themeStyles.getPropertyValue("--text-main").trim() || "#17212b";

  if (!content.trim().startsWith("<")) {
    content = `<html><head></head><body style="background:${previewBackground};color:${previewColor};font-family:monospace;padding:12px;margin:0;"><pre>${content}</pre></body></html>`;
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
            v-if="!responseIsBinary || binaryCanPreview || htmlCanPreview"
            :class="{ active: activeTab === 'preview' }"
            @click="activeTab = 'preview'"
          >
            Preview
          </button>
          <button
            :class="{ active: activeTab === 'headers' }"
            @click="activeTab = 'headers'"
          >
            Headers
          </button>
          <button
            v-if="testResult"
            :class="{
              active: activeTab === 'tests',
              'response-tests-passed':
                testResult.assertions.length &&
                testResult.assertions.every((item) => item.passed),
              'response-tests-failed':
                !testResult.assertions.every((item) => item.passed) ||
                testResult.error,
            }"
            @click="activeTab = 'tests'"
          >
            Tests
          </button>
          <button
            v-if="postRequestResult"
            :class="{ active: activeTab === 'script-output' }"
            @click="activeTab = 'script-output'"
          >
            {{ t("request.scriptOutput") }}
          </button>
        </div>
      </div>

      <!-- Menu / Dropdown de Busca -->
      <div v-if="response" class="search-wrapper">
        <button
          class="search-toggle-btn"
          :class="{ active: isSearchOpen || searchQuery }"
          @click="toggleSearch"
          title="Buscar na resposta"
        >
          <PhMagnifyingGlass :size="16" weight="bold"></PhMagnifyingGlass>
          <span v-if="searchQuery" class="search-badge"></span>
        </button>

        <div v-if="isSearchOpen" class="search-dropdown">
          <input
            ref="searchInputRef"
            type="text"
            v-model="searchQuery"
            placeholder="Search Response..."
            class="search-input"
            @keyup.enter="nextMatch"
            @keydown.esc="isSearchOpen = false"
          />
          <div class="search-controls">
            <span class="match-counter">
              {{
                totalMatches > 0
                  ? `${currentMatchIndex}/${totalMatches}`
                  : "0/0"
              }}
            </span>
            <button class="nav-arrow" @click="prevMatch" title="Anterior">
              <PhArrowUp size="14" weight="bold"></PhArrowUp>
            </button>
            <button class="nav-arrow" @click="nextMatch" title="Próximo">
              <PhArrowDown size="14" weight="bold"></PhArrowDown>
            </button>
            <span
              class="clear-search"
              @click="searchQuery = ''"
              title="Limpar busca"
            >
              <PhX :size="14" weight="bold"></PhX>
            </span>
          </div>
        </div>
      </div>

      <div v-if="response" class="metrics">
        <span
          :class="['status-badge', response.status < 400 ? 'success' : 'error']"
        >
          {{ response.status }} {{ response.status_text }}
        </span>
        <span class="time">{{ response.elapsed_ms }} ms</span>
        <button
          v-if="!responseIsBinary"
          class="copy-btn"
          @click="copyToClipboard"
          title="Copy response"
          aria-label="Copy response"
        >
          <span v-if="!isCopied" class="response-action-content">
            <span class="response-action-label">Copy</span>
            <PhClipboard :size="16" weight="bold" />
          </span>
          <span v-else class="response-action-content">
            <span class="response-action-label">Copied!</span>
            <PhCheck :size="14" weight="bold" />
          </span>
        </button>
        <button
          class="download-response-btn"
          type="button"
          title="Download response"
          aria-label="Download response"
          @click="downloadCurrentResponse"
        >
          <PhArrowDown :size="16" weight="bold" />
          <span class="response-action-label">Download</span>
        </button>
      </div>
    </div>

    <div class="response-body">
      <div v-if="error" class="error-msg">{{ error }}</div>

      <div
        v-else-if="response && activeTab === 'body' && responseIsBinary"
        class="response-binary-info"
      >
        <PhDownloadSimple class="response-file-icon" :size="32" aria-hidden="true" />
        <strong>{{ responseFileName(response, "response") }}</strong>
        <span>{{ binaryMimeType || "application/octet-stream" }}</span>
        <span>{{ responseSizeLabel(response) }}</span>
        <button
          type="button"
          class="download-response-btn"
          @click="downloadCurrentResponse"
        >
          <PhDownloadSimple :size="16" aria-hidden="true" />
          Download file
        </button>
      </div>

      <div
        v-else-if="response && activeTab === 'body'"
        class="response-body-text"
      >
        <div
          v-for="(line, index) in formattedBodyLines"
          :key="`${index}-${line}`"
          class="response-line"
        >
          <span class="line-number">{{ index + 1 }}</span>
          <span
            class="line-content"
            v-html="highlightedBody.split(/\r?\n/)[index] || ''"
          ></span>
        </div>
      </div>

      <div
        v-else-if="response && activeTab === 'preview'"
        class="preview-container"
      >
        <template v-if="responseIsBinary && !htmlCanPreview">
          <img
            v-if="binaryMimeType.startsWith('image/')"
            :src="binaryPreviewUrl"
            class="binary-image-preview"
            :alt="responseFileName(response, 'response')"
          />
          <iframe
            v-else-if="binaryMimeType === 'application/pdf'"
            :src="binaryPreviewUrl"
            class="binary-pdf-preview"
            :title="responseFileName(response, 'response')"
          />
        </template>
        <template v-else>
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
        </template>
      </div>

      <div
        v-else-if="response && activeTab === 'headers'"
        class="response-headers"
      >
        <table class="response-headers-table">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Value</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="[name, value] in responseHeaders" :key="name">
              <th scope="row">{{ name }}</th>
              <td>{{ value }}</td>
            </tr>
            <tr v-if="responseHeaders.length === 0">
              <td colspan="2" class="response-headers-empty">
                No response headers
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div
        v-else-if="response && activeTab === 'tests' && testResult"
        class="response-test-results"
      >
        <div class="response-test-results-header">
          <span>Test results</span>
          <span>{{ testResult.durationMs.toFixed(1) }} ms</span>
        </div>
        <div v-if="testResult.error" class="response-test-execution-error">
          {{ testResult.error }}
        </div>
        <div
          v-for="assertion in testResult.assertions"
          :key="assertion.name"
          class="response-test-assertion"
          :class="assertion.passed ? 'passed' : 'failed'"
        >
          <span class="response-test-assertion-status">
            {{ assertion.passed ? "Pass" : "Fail" }}
          </span>
          <span>{{ assertion.name }}</span>
          <span
            v-if="assertion.message"
            class="response-test-assertion-message"
          >
            {{ assertion.message }}
          </span>
        </div>
        <div
          v-if="!testResult.error && testResult.assertions.length === 0"
          class="response-test-empty"
        >
          No tests were registered.
        </div>
      </div>

      <div
        v-else-if="
          response && activeTab === 'script-output' && postRequestResult
        "
        class="response-test-results"
        aria-live="polite"
      >
        <div class="response-test-results-header">
          <span>{{ t("request.scriptOutput") }}</span>
          <span>{{ postRequestResult.durationMs.toFixed(1) }} ms</span>
        </div>
        <div
          v-if="postRequestResult.error"
          class="response-test-execution-error"
          role="alert"
        >
          {{ postRequestResult.error }}
        </div>
        <div
          v-for="(assertion, index) in postRequestResult.assertions"
          :key="`${index}-${assertion.name}`"
          class="response-test-assertion"
          :class="assertion.passed ? 'passed' : 'failed'"
        >
          <span class="response-test-assertion-status">
            {{
              assertion.passed
                ? t("request.assertionPassed")
                : t("request.assertionFailed")
            }}
          </span>
          <span>{{ assertion.name }}</span>
          <span
            v-if="assertion.message"
            class="response-test-assertion-message"
          >
            {{ assertion.message }}
          </span>
        </div>
        <pre
          v-if="postRequestResult.logs.length"
          class="response-test-console"
          >{{ postRequestResult.logs.join("\n") }}</pre
        >
        <div
          v-if="
            !postRequestResult.error &&
            !postRequestResult.assertions.length &&
            !postRequestResult.logs.length
          "
          class="response-test-empty"
        >
          {{ t("request.scriptOutput") }}
        </div>
      </div>

      <div v-else class="empty-state">Click to send request</div>
    </div>
  </div>
</template>

<style scoped>
@import "./../../styles/components/response-panel.css";
</style>
