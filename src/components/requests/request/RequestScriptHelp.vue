<script setup lang="ts">
import { useI18n } from "../../../i18n";
import type { RequestPanelState } from "../../../composables/requests/request/useRequestPanel";
import { PhX } from "@phosphor-icons/vue";
const { t } = useI18n();

defineProps<{ panel: RequestPanelState }>();
</script>

<template>
  <div
    v-if="panel.isTestHelpOpen"
    class="test-help-overlay"
    @click.self="panel.isTestHelpOpen = false"
  >
    <section class="test-help-dialog" role="dialog" aria-modal="true">
      <div class="test-help-header">
        <h2>Tests Script Reference</h2>
        <button
          class="test-help-close"
          title="Close reference"
          aria-label="Close test script reference"
          @click="panel.isTestHelpOpen = false"
        >
          <PhX :size="16" aria-hidden="true" />
        </button>
      </div>
      <div class="test-help-content">
        <h3>Registering tests</h3>
          <pre>
test("describes the assertion", () =&gt; {
  expect(response.status).toBe(200);
});</pre
        >
        <h3>Response</h3>
          <pre>
response.status
response.status_text
response.elapsed_ms
response.headers["content-type"]
response.body
response.json()</pre
        >
        <h3>Environment</h3>
          <pre>
ct.env.get("baseUrl")
ct.env.set("accessToken", response.json().token)</pre
        >
        <h3>Assertions</h3>
          <pre>
expect(value).toBe(expected)
expect(value).toBeCloseTo(expected, precision)
expect(value).toBeDefined()
expect(value).toBeFalsy()
expect(value).toBeGreaterThan(number)
expect(value).toBeGreaterThanOrEqual(number)
expect(value).toBeInstanceOf(Constructor)
expect(value).toBeLessThan(number)
expect(value).toBeLessThanOrEqual(number)
expect(value).toBeNaN()
expect(value).toBeNull()
expect(value).toBeTruthy()
expect(value).toBeUndefined()
expect(value).toExist()
expect(value).toEqual(expected)
expect(value).toContain(expected)</pre
        >
        <h3>JSON response example</h3>
          <pre>
test("Returns the created user", () =&gt; {
  const body = response.json();
  expect(body.id).toBeTruthy();
  expect(body.role).toBe("admin");
});</pre
        >
      </div>
    </section>
  </div>

  <div
    v-if="panel.isPreScriptHelpOpen"
    class="test-help-overlay"
    @click.self="panel.isPreScriptHelpOpen = false"
  >
    <section class="test-help-dialog" role="dialog" aria-modal="true">
      <div class="test-help-header">
        <h2>Pre-request Script Reference</h2>
        <button
          class="test-help-close"
          title="Close reference"
          aria-label="Close pre-request script reference"
          @click="panel.isPreScriptHelpOpen = false"
        >
          <PhX :size="16" aria-hidden="true" />
        </button>
      </div>
      <div class="test-help-content">
        <h3>Environment</h3>
          <pre>
ct.env.get("baseUrl")
ct.env.set("accessToken", response.json().token)</pre
        >
      </div>
    </section>
  </div>

  <div
    v-if="panel.isPostScriptHelpOpen"
    class="test-help-overlay"
    @click.self="panel.isPostScriptHelpOpen = false"
  >
    <section class="test-help-dialog" role="dialog" aria-modal="true">
      <div class="test-help-header">
        <h2>{{ t("request.postRequestHelpTitle") }}</h2>
        <button
          class="test-help-close"
          :title="t('common.close')"
          :aria-label="t('common.close')"
          @click="panel.isPostScriptHelpOpen = false"
        >
          <PhX :size="16" aria-hidden="true" />
        </button>
      </div>
      <div class="test-help-content">
        <p>{{ t("request.postRequestHelpDescription") }}</p>
        <h3>{{ t("request.postRequestResponse") }}</h3>
          <pre>
response.status
response.status_text
response.elapsed_ms
response.headers["content-type"]
response.body
response.json()</pre
        >
        <h3>{{ t("request.postRequestAssertions") }}</h3>
          <pre>
assert(response.status === 200, "Status is 200");
assert(response.json().success, "Response succeeded");
expect(response.status).toBe(200);
expect(response.json().items.length).toBe(3);</pre
        >
        <h3>{{ t("request.postRequestEnvironment") }}</h3>
          <pre>
ct.env.get("baseUrl")
ct.env.set("accessToken", response.json().token)</pre
        >
        <h3>{{ t("request.postRequestConsole") }}</h3>
          <pre>
console.log("Response status:", response.status);</pre
        >
      </div>
    </section>
  </div>
</template>
