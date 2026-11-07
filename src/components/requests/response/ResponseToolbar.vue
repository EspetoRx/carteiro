<script setup lang="ts">
import { computed, nextTick, ref, toRef } from "vue";
import { keyboardListIndex } from "../../../utils/app/keyboardNavigation";
import {
  PhArrowDown,
  PhArrowUp,
  PhArrowsLeftRight,
  PhCheck,
  PhClipboard,
  PhMagnifyingGlass,
  PhX,
} from "@phosphor-icons/vue";

import { useI18n } from "../../../i18n";
import type {
  ResponsePanelProps,
  ResponseTab,
} from "../../../types/requests/response";
import type { ResponsePanelState } from "../../../composables/requests/response/useResponsePanel";
const { t } = useI18n();

const props = defineProps<
  ResponsePanelProps & {
    panel: ResponsePanelState;
    idPrefix?: string;
    comparing: boolean;
  }
>();
const emit = defineEmits<{ (event: "toggle-comparison"): void }>();
const searchInputRef = toRef(props.panel, "searchInputRef");
const searchToggleRef = ref<HTMLButtonElement | null>(null);
async function closeSearch() {
  props.panel.toggleSearch();
  await nextTick();
  searchToggleRef.value?.focus();
}
const tabs = computed<Array<{ id: ResponseTab; label: string }>>(() => [
  { id: "body", label: t("request.sectionBody") },
  ...(!props.panel.responseIsBinary ||
  props.panel.binaryCanPreview ||
  props.panel.htmlCanPreview
    ? [{ id: "preview" as const, label: t("a11y.preview") }]
    : []),
  { id: "headers", label: t("request.sectionHeaders") },
  ...(props.testResult
    ? [{ id: "tests" as const, label: t("request.sectionTests") }]
    : []),
  ...(props.postRequestResult
    ? [{ id: "script-output" as const, label: t("request.scriptOutput") }]
    : []),
]);
async function navigate(event: KeyboardEvent) {
  const index = keyboardListIndex(
    event,
    tabs.value.findIndex((tab) => tab.id === props.panel.activeTab),
    tabs.value.length,
  );
  if (index === undefined) return;
  event.preventDefault();
  const list = (event.currentTarget as HTMLElement).parentElement;
  props.panel.activeTab = tabs.value[index].id;
  await nextTick();
  list?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
}
</script>

<template>
  <div class="response-header">
    <div class="header-left">
      <span class="title">{{ t("a11y.response") }}</span>
      <div
        v-if="response"
        class="sub-tabs"
        role="tablist"
        :aria-label="t('a11y.response')"
      >
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          role="tab"
          :id="idPrefix ? `${idPrefix}-tab-${tab.id}` : undefined"
          :data-response-tab="tab.id"
          :aria-selected="panel.activeTab === tab.id"
          :tabindex="panel.activeTab === tab.id ? 0 : -1"
          :aria-controls="idPrefix ? `${idPrefix}-panel` : undefined"
          :class="{
            active: panel.activeTab === tab.id,
            'response-tests-passed':
              tab.id === 'tests' &&
              !!testResult?.assertions.length &&
              testResult.assertions.every((item) => item.passed) &&
              !testResult.error,
            'response-tests-failed':
              tab.id === 'tests' &&
              !!testResult &&
              (!testResult.assertions.every((item) => item.passed) ||
                !!testResult.error),
          }"
          @click="panel.activeTab = tab.id"
          @keydown="navigate"
        >
          {{ tab.label }}
        </button>
      </div>
    </div>

    <button
      v-if="executions"
      type="button"
      class="compare-response-button"
      data-testid="compare-responses"
      :disabled="executions.length < 2"
      :aria-pressed="comparing"
      :aria-label="
        t(comparing ? 'execution.closeCompare' : 'execution.compare')
      "
      :title="t(comparing ? 'execution.closeCompare' : 'execution.compare')"
      @click="emit('toggle-comparison')"
    >
      <PhArrowsLeftRight :size="16" aria-hidden="true" />
    </button>

    <!-- Menu / Dropdown de Busca -->
    <div v-if="response" class="search-wrapper">
      <button
        ref="searchToggleRef"
        class="search-toggle-btn"
        :class="{ active: panel.isSearchOpen || panel.searchQuery }"
        @click="panel.toggleSearch"
        :title="t('a11y.searchResponse')"
        :aria-label="t('a11y.searchResponse')"
      >
        <PhMagnifyingGlass
          :size="16"
          weight="bold"
          aria-hidden="true"
        ></PhMagnifyingGlass>
        <span
          v-if="panel.searchQuery"
          class="search-badge"
          aria-hidden="true"
        ></span>
      </button>

      <div v-if="panel.isSearchOpen" class="search-dropdown">
        <input
          ref="searchInputRef"
          type="text"
          v-model="panel.searchQuery"
          :placeholder="t('a11y.searchResponse')"
          :aria-label="t('a11y.searchResponse')"
          class="search-input"
          @keyup.enter="panel.nextMatch"
          @keydown.esc.prevent.stop="closeSearch"
        />
        <div class="search-controls">
          <span class="match-counter">
            {{
              panel.totalMatches > 0
                ? `${panel.currentMatchIndex}/${panel.totalMatches}`
                : "0/0"
            }}
          </span>
          <button
            class="nav-arrow"
            @click="panel.prevMatch"
            :aria-label="t('a11y.previousMatch')"
            :title="t('a11y.previousMatch')"
          >
            <PhArrowUp size="14" weight="bold" aria-hidden="true"></PhArrowUp>
          </button>
          <button
            class="nav-arrow"
            @click="panel.nextMatch"
            :aria-label="t('a11y.nextMatch')"
            :title="t('a11y.nextMatch')"
          >
            <PhArrowDown
              size="14"
              weight="bold"
              aria-hidden="true"
            ></PhArrowDown>
          </button>
          <button
            type="button"
            class="clear-search"
            @click="panel.searchQuery = ''"
            :title="t('a11y.clearSearch')"
            :aria-label="t('a11y.clearSearch')"
          >
            <PhX :size="14" weight="bold" aria-hidden="true"></PhX>
          </button>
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
        :title="t('a11y.copyResponse')"
        :aria-label="t('a11y.copyResponse')"
      >
        <span v-if="!panel.isCopied" class="response-action-content">
          <span class="response-action-label">{{ t("gitFiles.copy") }}</span>
          <PhClipboard :size="16" weight="bold" aria-hidden="true" />
        </span>
        <span v-else class="response-action-content">
          <span class="response-action-label"
            >{{ t("gitFiles.copiedLabel") }}!</span
          >
          <PhCheck :size="14" weight="bold" aria-hidden="true" />
        </span>
      </button>
      <button
        class="download-response-btn"
        type="button"
        :title="t('flow.runner.downloadResponse')"
        :aria-label="t('flow.runner.downloadResponse')"
        @click="panel.downloadCurrentResponse"
      >
        <PhArrowDown :size="16" weight="bold" aria-hidden="true" />
        <span class="response-action-label">{{ t("a11y.downloadFile") }}</span>
      </button>
    </div>
  </div>
</template>
