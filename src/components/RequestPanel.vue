<script setup lang="ts">
import AuthPanel from "./AuthPanel.vue";
import { ref, watch } from "vue";
import type {
  HttpMethod,
  ParamItem,
  BodyType,
  AuthConfig,
} from "../types/http";
import ParamTable from "./ParamTable.vue";
import { VueMonacoEditor } from "@guolao/vue-monaco-editor";

const props = defineProps<{ method: HttpMethod }>();

const activeTab = ref<"params" | "headers" | "body" | "auth">("params");
const bodyType = ref<BodyType>("json");

// Sincroniza os headers com o App.vue
const headerParams = defineModel<ParamItem[]>("headerParams", {
  default: () => [],
});

// Mantém o estado da autenticação
const auth = defineModel<AuthConfig>("auth", {
  required: false,
  default: () => ({
    type: "none",
    bearerToken: "",
    basicUsername: "",
    basicPassword: "",
    apiKeyKey: "",
    apiKeyValue: "",
    apiKeyAddTo: "header",
    oauth2Token: "",
  }),
});

// Atualiza o Content-Type nos headers automaticamente ao mudar o tipo de body
watch(bodyType, (newType) => {
  const contentTypeMap: Record<BodyType, string> = {
    json: "application/json",
    text: "text/plain",
    urlencoded: "application/x-www-form-urlencoded",
  };

  const targetValue = contentTypeMap[newType];
  const list = [...headerParams.value];
  const existingHeader = list.find(
    (h) => h.key.toLowerCase() === "content-type",
  );

  if (existingHeader) {
    existingHeader.value = targetValue;
    existingHeader.enabled = true;
  } else {
    list.push({
      id: Date.now().toString(),
      key: "Content-Type",
      value: targetValue,
      enabled: true,
      show: true,
      isApiKey: false,
    });
  }
  headerParams.value = list;
});

// Se o método mudar para um que não suporta body, força a troca para 'params'
watch(
  () => props.method,
  (newMethod) => {
    if (
      !["POST", "PUT", "PATCH"].includes(newMethod) &&
      activeTab.value === "body"
    ) {
      activeTab.value = "params";
    }
  },
);

const reqBody = defineModel<string>("body", { default: "" });
const queryParams = defineModel<ParamItem[]>("queryParams", {
  default: () => [],
});

// Observa mudanças na autenticação e atualiza headers e query params
watch(
  auth,
  (newAuth) => {
    if (!newAuth) return;

    // 1. Limpa headers de Auth anteriores
    const hList = headerParams.value.filter((h) => {
      const keyLower = h.key.toLowerCase();
      if (keyLower === "authorization") return false;
      if (newAuth.apiKeyKey && keyLower === newAuth.apiKeyKey.toLowerCase()) {
        return false;
      }
      if (h.isApiKey) return false;
      return true;
    });

    // 2. Limpa query params de API Key anteriores
    const qList = queryParams.value.filter((q) => {
      if (
        newAuth.apiKeyKey &&
        q.key.toLowerCase() === newAuth.apiKeyKey.toLowerCase()
      ) {
        return false;
      }
      if (q.isApiKey) return false;
      return true;
    });

    // 3. Aplica a autenticação na lista correspondente
    if (newAuth.type === "bearer" && newAuth.bearerToken?.trim()) {
      hList.push({
        id: Date.now().toString(),
        key: "Authorization",
        value: `Bearer ${newAuth.bearerToken.trim()}`,
        enabled: true,
        show: true,
        isApiKey: false,
      });
    } else if (newAuth.type === "basic" && newAuth.basicUsername) {
      const encoded = btoa(
        `${newAuth.basicUsername}:${newAuth.basicPassword || ""}`,
      );
      hList.push({
        id: Date.now().toString(),
        key: "Authorization",
        value: `Basic ${encoded}`,
        enabled: true,
        show: true,
        isApiKey: false,
      });
    } else if (newAuth.type === "apikey" && newAuth.apiKeyKey?.trim()) {
      const key = newAuth.apiKeyKey.trim();
      const val = newAuth.apiKeyValue || "";

      if (newAuth.apiKeyAddTo === "header") {
        hList.push({
          id: Date.now().toString(),
          key,
          value: val,
          enabled: true,
          show: true,
          isApiKey: true,
        });
      } else if (newAuth.apiKeyAddTo === "queryParams") {
        qList.push({
          id: Date.now().toString(),
          key,
          value: val,
          enabled: true,
          show: true,
          isApiKey: true,
        });
      }
    } else if (newAuth.type === "oauth2" && newAuth.oauth2Token?.trim()) {
      hList.push({
        id: Date.now().toString(),
        key: "Authorization",
        value: `Bearer ${newAuth.oauth2Token.trim()}`,
        enabled: true,
        show: true,
        isApiKey: false,
      });
    }

    // Reatribuição atômica para disparar os eventos v-model do Vue
    headerParams.value = hList;
    queryParams.value = qList;
  },
  { deep: true, immediate: true },
);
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

      <button
        :class="{ active: activeTab === 'auth' }"
        @click="activeTab = 'auth'"
      >
        Auth
        <span
          v-if="auth && auth.type && auth.type !== 'none'"
          class="auth-indicator"
          title="Active Authentication"
        ></span>
      </button>
    </div>

    <div class="tab-content">
      <ParamTable v-if="activeTab === 'params'" v-model="queryParams" />
      <ParamTable v-if="activeTab === 'headers'" v-model="headerParams" />

      <AuthPanel v-if="activeTab === 'auth'" v-model="auth" />

      <div
        v-if="activeTab === 'body' && ['POST', 'PUT', 'PATCH'].includes(method)"
        class="body-container"
      >
        <div class="body-types">
          <label>
            <input type="radio" value="json" v-model="bodyType" /> JSON
          </label>
          <label>
            <input type="radio" value="text" v-model="bodyType" /> Text
          </label>
          <label>
            <input type="radio" value="urlencoded" v-model="bodyType" />
            URL-Encoded
          </label>
        </div>

        <div class="editor-wrapper">
          <VueMonacoEditor
            v-model:value="reqBody"
            :language="bodyType === 'json' ? 'json' : 'text'"
            theme="vs-dark"
            :options="{
              automaticLayout: true,
              minimap: { enabled: false },
              fontSize: 13,
              scrollBeyondLastLine: false,
              lineNumbers: 'on',
              tabSize: 2,
              formatOnPaste: true,
              formatOnType: true,
            }"
          />
        </div>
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

.body-container {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.body-types {
  display: flex;
  gap: 16px;
  font-size: 13px;
  color: var(--text-muted);
  padding-bottom: 4px;
}

.body-types label {
  display: flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
}

.editor-wrapper {
  height: 200px;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  overflow: hidden;
}

.badge {
  background: #3c3c3c;
  color: #aaa;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 10px;
  margin-left: 4px;
}

.auth-indicator {
  display: inline-block;
  width: 6px;
  height: 6px;
  background-color: #0e639c;
  border-radius: 50%;
  margin-left: 6px;
  vertical-align: middle;
}
</style>
