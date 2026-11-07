import { computed, ref, watch, nextTick, type Ref } from "vue";
import type { ResponsePanelProps, ResponseTab } from "../../../types/requests/response";
import { responseBytes } from "../../../utils/requests/responseFiles";
import responsePreviewTextCss from "../../../styles/requests/response-preview-text.css?raw";
import responsePreviewHighlightCss from "../../../styles/requests/response-preview-highlight.css?raw";
import { formatResponseBody } from "../../../utils/requests/responseFormatting";
import { responseHeader } from "../../../utils/requests/responseFiles";

export function useResponseSearch(
  props: ResponsePanelProps,
  activeTab: Ref<ResponseTab>,
  responseIsBinary: Ref<boolean>,
  htmlCanPreview: Ref<boolean>,
  themeRevision: Ref<number>,
) {
  const searchQuery = ref("");

  const currentMatchIndex = ref(0);

  const totalMatches = ref(0);

  const previewFrame = ref<HTMLIFrameElement | null>(null);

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
    return formatResponseBody(
      props.response.body,
      responseHeader(props.response, "content-type"),
    );
  });

  const formattedBodyLines = computed(() => {
    const lines = formattedBody.value.split(/\r?\n/);

    while (lines.length > 0 && lines[lines.length - 1] === "") {
      lines.pop();
    }

    return lines;
  });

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
      content = `<html><head><style>${responsePreviewTextCss}</style></head><body style="background:${previewBackground};color:${previewColor};"><pre>${content}</pre></body></html>`;
    }

    const query = searchQuery.value.trim();
    if (query) {
      const styleInjection = `<style>${responsePreviewHighlightCss}</style>`;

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

  return {
    searchQuery,
    currentMatchIndex,
    totalMatches,
    previewFrame,
    isSearchOpen,
    searchInputRef,
    toggleSearch,
    formattedBody,
    formattedBodyLines,
    highlightedBody,
    previewSrcDoc,
    nextMatch,
    prevMatch,
  };
}
