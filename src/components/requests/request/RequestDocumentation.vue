<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "../../../i18n";
import type {
  AuthConfig,
  BodyType,
  HttpMethod,
  ParamItem,
} from "../../../types/requests/http";
import type { OpenApiOperationContract } from "../../../types/workspaces/openapi";
import OpenApiContractPanel from "./OpenApiContractPanel.vue";

const props = defineProps<{
  method: HttpMethod;
  url: string;
  operation?: OpenApiOperationContract;
  components?: unknown;
  openApiVersion?: string;
  pathParams: ParamItem[];
  queryParams: ParamItem[];
  headerParams: ParamItem[];
  reqBody: string;
  bodyType: BodyType;
  auth: AuthConfig;
}>();
const emit = defineEmits<{
  (event: "update:operation", operation: OpenApiOperationContract): void;
}>();
const { t } = useI18n();
const endpoint = computed(() =>
  props.url.split(/[?#]/)[0].replace(/(\/\/)[^/]*@/, "$1"),
);
const parameters = computed(() => {
  const entries = [
    { location: "path", parameters: props.pathParams },
    { location: "query", parameters: props.queryParams },
    { location: "header", parameters: props.headerParams },
  ].flatMap(({ location, parameters }) =>
    parameters
      .filter((parameter) => parameter.enabled && parameter.key.trim())
      .map(({ id, key }) => ({ location, id, key })),
  );
  const query = props.url.split("?")[1]?.split("#")[0] ?? "";
  for (const key of new URLSearchParams(query).keys()) {
    if (
      key &&
      !entries.some(
        (parameter) => parameter.location === "query" && parameter.key === key,
      )
    ) {
      entries.push({ id: `url-${key}`, key, location: "query" });
    }
  }
  return entries;
});
</script>

<template>
  <section class="request-documentation" :aria-label="t('app.documentation')">
    <OpenApiContractPanel
      v-if="operation"
      :operation="operation"
      :components="components"
      :open-api-version="openApiVersion"
      :path-params="pathParams"
      :query-params="queryParams"
      :header-params="headerParams"
      :req-body="reqBody"
      @update:operation="emit('update:operation', $event)"
    />
    <template v-else>
      <h3>{{ t("app.documentation") }}</h3>
      <p>{{ t("request.documentation.generated") }}</p>
      <code class="request-documentation__endpoint"
        >{{ method }} {{ endpoint }}</code
      >
      <div v-if="parameters.length">
        <h4>{{ t("openapi.parameters") }}</h4>
        <ul>
          <li
            v-for="parameter in parameters"
            :key="`${parameter.location}-${parameter.id}`"
          >
            {{ parameter.location }}: {{ parameter.key }}
          </li>
        </ul>
      </div>
      <div v-if="auth.type !== 'none'">
        <h4>Auth</h4>
        <p>{{ auth.type }}</p>
      </div>
      <div v-if="reqBody">
        <h4>{{ t("openapi.requestBody") }}</h4>
        <p>{{ bodyType }}</p>
      </div>
    </template>
  </section>
</template>

<style scoped>
.request-documentation {
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 13px;
}

.request-documentation h3 {
  margin-top: 0;
}

.request-documentation__endpoint {
  display: block;
  white-space: pre-wrap;
}
</style>
