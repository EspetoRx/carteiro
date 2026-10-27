<script setup lang="ts">
import { useI18n } from "../../../i18n";
import type { ResponsePanelProps } from "../../../types/requests/response";
import type { ResponsePanelState } from "../../../composables/requests/response/useResponsePanel";
const { t } = useI18n();

defineProps<ResponsePanelProps & { panel: ResponsePanelState }>();
</script>

<template>
  <div
    v-if="response && panel.activeTab === 'tests' && testResult"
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
      response && panel.activeTab === 'script-output' && postRequestResult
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
</template>
