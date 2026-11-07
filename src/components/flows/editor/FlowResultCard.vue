<script setup lang="ts">
import { computed } from "vue";
import type { FlowStepResult } from "../../../types/flows/flow";
import type { SavedRequest } from "../../../types/workspaces/workspace";
import type { HttpResponsePayload } from "../../../types/requests/http";
import { PhArrowDown } from "@phosphor-icons/vue";
import {
  downloadResponseFile, isBinaryResponse, responseBytes, responseFileName, responseMimeType,
} from "../../../utils/requests/responseFiles";
import { useI18n } from "../../../i18n";
import { showAppAlert } from "../../../composables/app/useAppAlerts";
import { failedFlowResult } from "../../../utils/flows/resultAnalysis";

const props = defineProps<{
  result: FlowStepResult & { repeatIndex: number };
  request?: SavedRequest;
}>();
const { t } = useI18n();
const responseName = computed(() => props.request?.name || `flow-response-${props.result.repeatIndex || 1}`);

function flowResponsePreviewUrl(response: HttpResponsePayload) {
  if (!response.body_base64) return "";
  return `data:${responseMimeType(response) || "application/octet-stream"};base64,${response.body_base64}`;
}

function flowResponseSize(response: HttpResponsePayload) {
  const size = response.body_size ?? responseBytes(response).byteLength;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(2)} MB`;
}

async function downloadFlowResponse(
  response: HttpResponsePayload,
  name: string,
) {
  try {
    await downloadResponseFile(response, name);
  } catch (error) {
    console.error("Unable to download flow response:", error);
    showAppAlert(t("flow.runner.downloadError"));
  }
}
</script>

<template>
  <div
    class="flow-step-output-card"
    :class="{
      'success-highlight':
        result.response &&
        result.response.status >= 200 &&
        result.response.status < 300 &&
        !failedFlowResult(result),
      'error-highlight': failedFlowResult(result),
    }"
  >
    <div class="output-card-header">
      <span class="output-step-name">
        <span
          v-if="request"
          class="flow-method-badge"
          :class="
            (request?.method || 'GET').toLowerCase()
          "
        >
          {{ request?.method || "GET" }}
        </span>
        {{ request?.name || t("flow.runner.step", { stepId: result.stepId }) }}
        {{ t("flow.runner.stepId", { stepId: result.stepId }) }}
        <span v-if="result.repeatIndex" class="repeat-tag"
          >{{ t("flow.runner.repeatIndex", { count: result.repeatIndex }) }}</span
        >
      </span>
      <span v-if="result.error" class="status-badge error">
        {{ t("flow.runner.error") }}
      </span>
      <span v-else-if="result.response" class="status-badge success">
        {{ result.response.status }} {{ result.response.status_text }}
      </span>
    </div>
    <div v-if="result.error" class="flow-output-error">
      {{ result.error }}
    </div>
    <details v-if="result.testResult || result.postRequestResult" class="flow-test-review" open>
      <summary>{{ t("execution.reviewTests") }}</summary>
      <template v-for="(script, index) in [result.testResult, result.postRequestResult]" :key="index">
        <template v-if="script">
          <strong>{{ index === 0 ? t("execution.tests") : t("flow.runner.postResponseScript") }} · {{ script.durationMs.toFixed(1) }} ms</strong>
          <p v-if="script.error" class="failed">{{ script.error }}</p>
          <ul>
            <li v-for="(assertion, assertionIndex) in script.assertions" :key="assertionIndex" :class="{ failed: !assertion.passed }">
              {{ t(assertion.passed ? "flow.runner.passed" : "flow.runner.failed") }}: {{ assertion.name }}
              <span v-if="assertion.message"> — {{ assertion.message }}</span>
            </li>
          </ul>
        </template>
      </template>
    </details>
    <div v-if="result.response">
      <details class="flow-result-headers">
        <summary>Headers</summary>
        <table><tbody><tr v-for="(value, name) in result.response.headers" :key="name"><th scope="row">{{ name }}</th><td>{{ value }}</td></tr></tbody></table>
      </details>
      <div class="output-meta-info">
        {{ t("flow.runner.duration") }}:
        {{ result.durationMs.toFixed(0) }}
        ms
      </div>
      <div class="flow-response-file-toolbar">
        <span>
          {{ responseMimeType(result.response) || "text/plain" }}
          · {{ flowResponseSize(result.response) }}
        </span>
        <button
          type="button"
          @click="
            downloadFlowResponse(
              result.response,
              responseName,
            )
          "
        >
          <PhArrowDown :size="14" weight="regular" />
          {{ t("flow.runner.downloadResponse") }}
        </button>
      </div>
      <div
        v-if="isBinaryResponse(result.response)"
        class="flow-binary-preview"
      >
        <img
          v-if="responseMimeType(result.response).startsWith('image/')"
          :src="flowResponsePreviewUrl(result.response)"
          :alt="
            responseFileName(result.response, responseName)
          "
        />
        <iframe
          v-else-if="
            responseMimeType(result.response) === 'application/pdf'
          "
          :src="flowResponsePreviewUrl(result.response)"
          :title="
            responseFileName(result.response, responseName)
          "
        />
        <div v-else class="flow-binary-file-label">
          {{
            responseFileName(result.response, responseName)
          }}
          · {{ t("flow.runner.binaryResponse") }}
        </div>
      </div>
      <div v-if="result.testResult" class="output-tests">
        {{ t("flow.runner.testsPassed", {
          count:
            result.testResult.assertions?.filter(a => a.passed).length || 0,
        }) }}
      </div>
      <div
        v-if="result.postRequestResult"
        class="output-post-request"
      >
        <pre v-if="result.postRequestResult.logs.length">{{
          result.postRequestResult.logs.join("\n")
        }}</pre>
      </div>
      <pre
        v-if="!isBinaryResponse(result.response)"
        class="response-body-pre"
        >{{ result.response.body }}</pre
      >
    </div>
  </div>
</template>
