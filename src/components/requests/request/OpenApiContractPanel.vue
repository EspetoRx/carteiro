<script setup lang="ts">
import { computed, ref } from "vue";
import { PhPaperPlaneTilt } from "@phosphor-icons/vue";
import { useI18n } from "../../../i18n";
import type { ParamItem } from "../../../types/requests/http";
import type { OpenApiOperationContract } from "../../../types/workspaces/openapi";
import { validateOpenApiRequest } from "../../../utils/openapi/openapi";

const props = defineProps<{
  operation: OpenApiOperationContract;
  components?: unknown;
  openApiVersion?: string;
  pathParams: ParamItem[];
  queryParams: ParamItem[];
  headerParams: ParamItem[];
  reqBody: string;
}>();
const emit = defineEmits<{
  (event: "update:operation", operation: OpenApiOperationContract): void;
}>();
const { t } = useI18n();
const hasValidated = ref(false);
const validationErrors = computed(() =>
  validateOpenApiRequest(
    props.operation,
    props.components,
    {
      pathParams: props.pathParams,
      queryParams: props.queryParams,
      headerParams: props.headerParams,
      reqBody: props.reqBody,
    },
    props.openApiVersion,
  ),
);

function updateDocumentation(field: "summary" | "description", value: string) {
  const operation = JSON.parse(
    JSON.stringify(props.operation),
  ) as OpenApiOperationContract;
  operation[field] = value || undefined;
  emit("update:operation", operation);
}

function validate() {
  hasValidated.value = true;
}

function responseDescription(response: unknown) {
  if (!response || typeof response !== "object") return "";
  const description = (response as Record<string, unknown>).description;
  return typeof description === "string" ? description : "";
}

function parameterLabel(
  parameter: OpenApiOperationContract["parameters"][number],
) {
  return `${parameter.in}: ${parameter.name}${parameter.required ? ` (${t("openapi.required")})` : ""}`;
}
</script>

<template>
  <section class="openapi-contract-panel" aria-label="OpenAPI contract">
    <div class="openapi-contract-panel__heading">
      <div>
        <label class="openapi-contract-panel__field">
          <span>{{ t("openapi.summary") }}</span>
          <div class="openapi-contract-panel__summary-control">
            <input
              :id="`openapi-operation-summary-${operation.operationId}`"
              :value="operation.summary || ''"
              :aria-label="t('openapi.summary')"
              @input="
                updateDocumentation(
                  'summary',
                  ($event.target as HTMLInputElement).value,
                )
              "
            />
            <button
              type="button"
              :aria-label="`${t('openapi.validate')}: ${props.operation.method} ${props.operation.path}`"
              :title="t('openapi.validate')"
              class="openapi-contract-panel__validate"
              @click="validate"
            >
              <span>{{ t("openapi.validate") }}</span>
              <PhPaperPlaneTilt :size="16" aria-hidden="true" />
            </button>
          </div>
        </label>
        <label class="openapi-contract-panel__field">
          <span>{{ t("openapi.description") }}</span>
          <textarea
            :id="`openapi-operation-description-${operation.operationId}`"
            :value="operation.description || ''"
            :aria-label="t('openapi.description')"
            rows="3"
            @input="
              updateDocumentation(
                'description',
                ($event.target as HTMLTextAreaElement).value,
              )
            "
          />
        </label>
        <small>{{ operation.method }} {{ operation.path }}</small>
      </div>
    </div>

    <p
      v-if="operation.outdated"
      class="openapi-contract-panel__outdated"
      role="status"
    >
      {{ t("openapi.outdated") }}
    </p>

    <ul
      v-if="validationErrors.length || hasValidated"
      class="openapi-contract-panel__results"
      :class="{
        'openapi-contract-panel__results--valid': validationErrors.length === 0,
      }"
      role="status"
      aria-live="polite"
    >
      <li v-if="validationErrors.length === 0">{{ t("openapi.valid") }}</li>
      <li v-for="(error, index) in validationErrors" :key="`${index}-${error}`">
        {{ error }}
      </li>
    </ul>

    <div class="openapi-contract-panel__details">
      <div v-if="operation.parameters.length">
        <h4>{{ t("openapi.parameters") }}</h4>
        <ul>
          <li
            v-for="parameter in operation.parameters"
            :key="`${parameter.in}-${parameter.name}`"
          >
            <strong>{{ parameterLabel(parameter) }}</strong>
            <span v-if="parameter.description">
              — {{ parameter.description }}</span
            >
          </li>
        </ul>
      </div>
      <div v-if="operation.requestBody">
        <h4>{{ t("openapi.requestBody") }}</h4>
        <p v-if="operation.requestBody.description">
          {{ operation.requestBody.description }}
        </p>
        <p>
          {{
            operation.requestBody.required
              ? t("openapi.required")
              : t("openapi.optional")
          }}
          <span v-if="Object.keys(operation.requestBody.content).length">
            · {{ Object.keys(operation.requestBody.content).join(", ") }}
          </span>
        </p>
      </div>
      <div v-if="Object.keys(operation.responses).length">
        <h4>{{ t("openapi.responses") }}</h4>
        <ul>
          <li v-for="(response, status) in operation.responses" :key="status">
            <strong>{{ status }}</strong>
            <span v-if="responseDescription(response)">
              — {{ responseDescription(response) }}</span
            >
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
.openapi-contract-panel {
  margin: 0.6rem 0;
  padding: 0.75rem;
  border: 1px solid var(--border-color, #444);
  border-radius: 6px;
  background: var(--surface-secondary, rgba(127, 127, 127, 0.08));
  font-size: 0.9rem;
}

.openapi-contract-panel__heading {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.75rem;
}

.openapi-contract-panel__heading > div {
  width: 100%;
  min-width: 0;
}

.openapi-contract-panel__heading p,
.openapi-contract-panel__details p {
  margin: 0.35rem 0;
  white-space: pre-wrap;
}

.openapi-contract-panel__field {
  display: grid;
  gap: 4px;
  margin-bottom: 8px;
}

.openapi-contract-panel__field input,
.openapi-contract-panel__field textarea {
  display: block;
  min-width: 0;
  box-sizing: border-box;
  width: 100%;
  padding: 6px 8px;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  background-color: var(--bg-input);
  color: var(--text-main);
  font: inherit;
}

.openapi-contract-panel__summary-control {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-width: 0;
}

.openapi-contract-panel__summary-control input {
  flex: 1 1 auto;
  width: 0;
  height: 35px;
  padding-right: 8px;
}

.openapi-contract-panel__field textarea {
  min-height: 76px;
  resize: vertical;
}

.openapi-contract-panel__field :is(input, textarea):focus-visible {
  border-color: var(--accent-color);
}

.openapi-contract-panel__heading small {
  opacity: 0.75;
}

.openapi-contract-panel__validate {
  display: inline-flex;
  flex: 0 0 auto;
  min-width: 110px;
  height: 35px;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 12px;
  border: 0;
  border-radius: 4px;
  background: var(--accent-color);
  color: var(--text-on-accent);
  font: inherit;
  font-weight: 400;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background 0.2s ease,
    transform 0.2s ease,
    opacity 0.2s ease;
}

.openapi-contract-panel__validate:hover:not(:disabled) {
  background: var(--accent-hover);
}

.openapi-contract-panel__validate:active:not(:disabled) {
  transform: translateY(1px);
}

.openapi-contract-panel__validate:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.openapi-contract-panel__results,
.openapi-contract-panel__details ul {
  margin: 0.5rem 0;
  padding-left: 1.25rem;
}

.openapi-contract-panel__results--valid {
  color: var(--success-color, #2e9d55);
}

.openapi-contract-panel__outdated {
  color: var(--warning-color, #c98518);
}

.openapi-contract-panel__details {
  margin-top: 0.5rem;
}

.openapi-contract-panel__details h4 {
  margin: 0.75rem 0 0.25rem;
}
</style>
