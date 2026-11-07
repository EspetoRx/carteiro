<script setup lang="ts">
import { PhDownloadSimple } from "@phosphor-icons/vue";
import { responseFileName } from "../../utils/requests/responseFiles";
import type { ResponsePanelProps } from "../../types/requests/response";
import { useResponsePanel } from "../../composables/requests/response/useResponsePanel";
import ResponseToolbar from "./response/ResponseToolbar.vue";
import ResponsePreview from "./response/ResponsePreview.vue";
import ResponseScriptResults from "./response/ResponseScriptResults.vue";
import ResponseComparison from "./response/ResponseComparison.vue";
import { ref, useId } from "vue";
import { useResponseAnnouncement } from "../../composables/requests/response/useResponseAnnouncement";
import { useI18n } from "../../i18n";

const props = defineProps<ResponsePanelProps>();
const panel = useResponsePanel(props);
const comparing = ref(false);
const { t } = useI18n();
const responseId = `response-${useId()}`;
const announcement = useResponseAnnouncement(props);
</script>

<template>
  <div class="response-panel" role="region" :aria-label="t('a11y.response')">
    <p
      :id="`${responseId}-announcement`"
      class="sr-only execution-announcement"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {{ announcement }}
    </p>
    <ResponseToolbar
      v-bind="props"
      :panel="panel"
      :id-prefix="responseId"
      :comparing="comparing"
      @toggle-comparison="comparing = !comparing"
    />
    <div
      class="response-body"
      :id="`${responseId}-panel`"
      :role="response ? 'tabpanel' : 'region'"
      :aria-labelledby="
        response && !comparing
          ? `${responseId}-tab-${panel.activeTab}`
          : undefined
      "
      :aria-label="comparing || !response ? t('a11y.response') : undefined"
      tabindex="0"
      :aria-busy="loading"
    >
      <ResponseComparison
        v-if="comparing && executions"
        :executions="executions"
        :initial-id="executionId"
      />
      <div v-else-if="error" class="error-msg">{{ error }}</div>

      <div
        v-else-if="
          response && panel.activeTab === 'body' && panel.responseIsBinary
        "
        class="response-binary-info"
      >
        <PhDownloadSimple
          class="response-file-icon"
          :size="32"
          aria-hidden="true"
        />
        <strong>{{ responseFileName(response, "response") }}</strong>
        <span>{{ panel.binaryMimeType || "application/octet-stream" }}</span>
        <span>{{ panel.responseSizeLabel(response) }}</span>
        <button
          type="button"
          class="download-response-btn"
          @click="panel.downloadCurrentResponse"
        >
          <PhDownloadSimple :size="16" aria-hidden="true" />
          {{ t("a11y.downloadFile") }}
        </button>
      </div>

      <div
        v-else-if="response && panel.activeTab === 'body'"
        class="response-body-text"
      >
        <div
          v-for="(line, index) in panel.formattedBodyLines"
          :key="`${index}-${line}`"
          class="response-line"
        >
          <span class="line-number" aria-hidden="true">{{ index + 1 }}</span>
          <span
            class="line-content"
            v-html="panel.highlightedBody.split(/\r?\n/)[index] || ''"
          ></span>
        </div>
      </div>

      <ResponsePreview
        v-else-if="response && panel.activeTab === 'preview'"
        :panel="panel"
        :response="response"
      />

      <div
        v-else-if="response && panel.activeTab === 'headers'"
        class="response-headers"
      >
        <table class="response-headers-table">
          <thead>
            <tr>
              <th scope="col">{{ t("a11y.headerName") }}</th>
              <th scope="col">{{ t("a11y.headerValue") }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="[name, value] in panel.responseHeaders" :key="name">
              <th scope="row">{{ name }}</th>
              <td>{{ value }}</td>
            </tr>
            <tr v-if="panel.responseHeaders.length === 0">
              <td colspan="2" class="response-headers-empty">
                {{ t("a11y.noResponseHeaders") }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <ResponseScriptResults
        v-else-if="
          response &&
          ((panel.activeTab === 'tests' && testResult) ||
            (panel.activeTab === 'script-output' && postRequestResult))
        "
        v-bind="props"
        :panel="panel"
      />

      <div v-else class="empty-state">{{ t("a11y.emptyResponse") }}</div>
    </div>
  </div>
</template>

<style src="../../styles/requests/response-panel.css"></style>
<style src="../../styles/requests/response-comparison.css"></style>
