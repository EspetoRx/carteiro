<script setup lang="ts">
import { PhDownloadSimple } from "@phosphor-icons/vue";
import { responseFileName } from "../../utils/requests/responseFiles";
import type { ResponsePanelProps } from "../../types/requests/response";
import { useResponsePanel } from "../../composables/requests/response/useResponsePanel";
import ResponseToolbar from "./response/ResponseToolbar.vue";
import ResponsePreview from "./response/ResponsePreview.vue";
import ResponseScriptResults from "./response/ResponseScriptResults.vue";
import ResponseComparison from "./response/ResponseComparison.vue";
import { ref } from "vue";
import { useI18n } from "../../i18n";

const props = defineProps<ResponsePanelProps>();
const panel = useResponsePanel(props);
const comparing = ref(false);
const { t } = useI18n();
</script>

<template>
  <div class="response-panel">
    <ResponseToolbar v-bind="props" :panel="panel" />
    <button v-if="executions" type="button" class="compare-response-button" data-testid="compare-responses"
      :disabled="executions.length < 2" :aria-pressed="comparing" @click="comparing = !comparing">
      {{ t(comparing ? "execution.closeCompare" : "execution.compare") }}
    </button>
    <ResponseComparison v-if="comparing && executions" :executions="executions" :initial-id="executionId" />

    <div v-else class="response-body">
      <div v-if="error" class="error-msg">{{ error }}</div>

      <div
        v-else-if="response && panel.activeTab === 'body' && panel.responseIsBinary"
        class="response-binary-info"
      >
        <PhDownloadSimple class="response-file-icon" :size="32" aria-hidden="true" />
        <strong>{{ responseFileName(response, "response") }}</strong>
        <span>{{ panel.binaryMimeType || "application/octet-stream" }}</span>
        <span>{{ panel.responseSizeLabel(response) }}</span>
        <button
          type="button"
          class="download-response-btn"
          @click="panel.downloadCurrentResponse"
        >
          <PhDownloadSimple :size="16" aria-hidden="true" />
          Download file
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
          <span class="line-number">{{ index + 1 }}</span>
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
              <th scope="col">Name</th>
              <th scope="col">Value</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="[name, value] in panel.responseHeaders" :key="name">
              <th scope="row">{{ name }}</th>
              <td>{{ value }}</td>
            </tr>
            <tr v-if="panel.responseHeaders.length === 0">
              <td colspan="2" class="response-headers-empty">
                No response headers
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

      <div v-else class="empty-state">Click to send request</div>
    </div>
  </div>
</template>

<style src="../../styles/requests/response-panel.css"></style>
<style src="../../styles/requests/response-comparison.css"></style>
