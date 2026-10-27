<script setup lang="ts">
import { toRef } from "vue";
import { PhArrowDown, PhArrowUp, PhCheck, PhClipboard, PhMagnifyingGlass, PhX } from "@phosphor-icons/vue";

import { useI18n } from "../../../i18n";
import type { ResponsePanelProps } from "../../../types/requests/response";
import type { ResponsePanelState } from "../../../composables/requests/response/useResponsePanel";
const { t } = useI18n();

const props = defineProps<ResponsePanelProps & { panel: ResponsePanelState }>();
const searchInputRef = toRef(props.panel, "searchInputRef");
</script>

<template>
  <div class="response-header">
    <div class="header-left">
      <span class="title">Response</span>
      <div v-if="response" class="sub-tabs">
        <button
          :class="{ active: panel.activeTab === 'body' }"
          @click="panel.activeTab = 'body'"
        >
          Body
        </button>
        <button
          v-if="!panel.responseIsBinary || panel.binaryCanPreview || panel.htmlCanPreview"
          :class="{ active: panel.activeTab === 'preview' }"
          @click="panel.activeTab = 'preview'"
        >
          Preview
        </button>
        <button
          :class="{ active: panel.activeTab === 'headers' }"
          @click="panel.activeTab = 'headers'"
        >
          Headers
        </button>
        <button
          v-if="testResult"
          :class="{
            active: panel.activeTab === 'tests',
            'response-tests-passed':
              testResult.assertions.length &&
              testResult.assertions.every((item) => item.passed),
            'response-tests-failed':
              !testResult.assertions.every((item) => item.passed) ||
              testResult.error,
          }"
          @click="panel.activeTab = 'tests'"
        >
          Tests
        </button>
        <button
          v-if="postRequestResult"
          :class="{ active: panel.activeTab === 'script-output' }"
          @click="panel.activeTab = 'script-output'"
        >
          {{ t("request.scriptOutput") }}
        </button>
      </div>
    </div>

    <!-- Menu / Dropdown de Busca -->
    <div v-if="response" class="search-wrapper">
      <button
        class="search-toggle-btn"
        :class="{ active: panel.isSearchOpen || panel.searchQuery }"
        @click="panel.toggleSearch"
        title="Buscar na resposta"
      >
        <PhMagnifyingGlass :size="16" weight="bold"></PhMagnifyingGlass>
        <span v-if="panel.searchQuery" class="search-badge"></span>
      </button>

      <div v-if="panel.isSearchOpen" class="search-dropdown">
        <input
          ref="searchInputRef"
          type="text"
          v-model="panel.searchQuery"
          placeholder="Search Response..."
          class="search-input"
          @keyup.enter="panel.nextMatch"
          @keydown.esc="panel.isSearchOpen = false"
        />
        <div class="search-controls">
          <span class="match-counter">
            {{
              panel.totalMatches > 0
                ? `${panel.currentMatchIndex}/${panel.totalMatches}`
                : "0/0"
            }}
          </span>
          <button class="nav-arrow" @click="panel.prevMatch" title="Anterior">
            <PhArrowUp size="14" weight="bold"></PhArrowUp>
          </button>
          <button class="nav-arrow" @click="panel.nextMatch" title="Próximo">
            <PhArrowDown size="14" weight="bold"></PhArrowDown>
          </button>
          <span
            class="clear-search"
            @click="panel.searchQuery = ''"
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
        v-if="!panel.responseIsBinary"
        class="copy-btn"
        @click="panel.copyToClipboard"
        title="Copy response"
        aria-label="Copy response"
      >
        <span v-if="!panel.isCopied" class="response-action-content">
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
        @click="panel.downloadCurrentResponse"
      >
        <PhArrowDown :size="16" weight="bold" />
        <span class="response-action-label">Download</span>
      </button>
    </div>
  </div>
</template>
