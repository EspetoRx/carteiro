<script setup lang="ts">
import { ref } from "vue";
import type { HttpMethod, ParamItem } from "../types/http";
import ParamTable from "./ParamTable.vue";

defineProps<{ method: HttpMethod }>();

const activeTab = ref<"params" | "headers" | "body">("params");
const reqBody = defineModel<string>("body", { default: "" });
const queryParams = defineModel<ParamItem[]>("queryParams", {
  default: () => [],
});
const headerParams = defineModel<ParamItem[]>("headerParams", {
  default: () => [],
});
</script>

<template>
  <div class="request-panel">
    <div class="tabs">
      <button
        :class="{ active: activeTab === 'params' }"
        @click="activeTab = 'params'"
      >
        Params
        <span v-if="queryParams.filter((p) => p.enabled).length" class="badge">
          {{ queryParams.filter((p) => p.enabled).length }}
        </span>
      </button>
      <button
        :class="{ active: activeTab === 'headers' }"
        @click="activeTab = 'headers'"
      >
        Headers
        <span v-if="headerParams.filter((h) => h.enabled).length" class="badge">
          {{ headerParams.filter((h) => h.enabled).length }}
        </span>
      </button>
      <button
        v-if="['POST', 'PUT', 'PATCH'].includes(method)"
        :class="{ active: activeTab === 'body' }"
        @click="activeTab = 'body'"
      >
        Body
      </button>
    </div>

    <div class="tab-content">
      <ParamTable v-if="activeTab === 'params'" v-model="queryParams" />

      <ParamTable v-if="activeTab === 'headers'" v-model="headerParams" />

      <div
        v-if="activeTab === 'body' && ['POST', 'PUT', 'PATCH'].includes(method)"
      >
        <textarea
          v-model="reqBody"
          rows="8"
          placeholder='{ "key": "value" }'
        ></textarea>
      </div>
    </div>
  </div>
</template>

<style scoped>
.request-panel {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 6px;
  padding: 12px;
}

.tab-content textarea {
  width: 100%;
  background: var(--bg-dark);
  color: var(--text-main);
  border: 1px solid var(--border-color);
  border-radius: 4px;
  padding: 8px;
  font-family: monospace;
  font-size: 13px;
  resize: vertical;
  box-sizing: border-box;
}

.badge {
  background: #3c3c3c;
  color: #aaa;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 10px;
  margin-left: 4px;
}
</style>
