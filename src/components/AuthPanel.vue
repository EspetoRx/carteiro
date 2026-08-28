<script setup lang="ts">
import type { AuthConfig } from "../types/http";

const auth = defineModel<AuthConfig | undefined>({
  required: false,
  default: () =>
    ({
      type: "none",
      bearerToken: "",
      basicUsername: "",
      basicPassword: "",
      apiKeyKey: "",
      apiKeyValue: "",
      apiKeyAddTo: "header",
      oauth2Token: "",
    }) as AuthConfig,
});

function updateField(field: keyof AuthConfig, value: string) {
  const current = auth.value || {
    type: "none",
    bearerToken: "",
    basicUsername: "",
    basicPassword: "",
    apiKeyKey: "",
    apiKeyValue: "",
    apiKeyAddTo: "header",
    oauth2Token: "",
  };

  // Cria um novo objeto para forçar o Vue a notificar o componente pai imediatamente
  auth.value = {
    ...current,
    [field]: value,
  };
}

function setType(newType: AuthConfig["type"]) {
  updateField("type", newType);
}
</script>

<template>
  <div v-if="auth" class="auth-panel">
    <div class="auth-sidebar">
      <div
        class="sidebar-item"
        :class="{ active: auth.type === 'none' }"
        @click="setType('none')"
      >
        No Auth
      </div>
      <div
        class="sidebar-item"
        :class="{ active: auth.type === 'bearer' }"
        @click="setType('bearer')"
      >
        Bearer Token
      </div>
      <div
        class="sidebar-item"
        :class="{ active: auth.type === 'basic' }"
        @click="setType('basic')"
      >
        Basic Auth
      </div>
      <div
        class="sidebar-item"
        :class="{ active: auth.type === 'apiKey' }"
        @click="setType('apiKey')"
      >
        API Key
      </div>
      <div
        class="sidebar-item"
        :class="{ active: auth.type === 'oauth2' }"
        @click="setType('oauth2')"
      >
        OAuth 2.0
      </div>
    </div>

    <div class="auth-content">
      <!-- No Auth -->
      <div v-if="auth.type === 'none'" class="auth-form-group">
        <p class="auth-desc">This request does not use any authorization.</p>
      </div>

      <!-- Bearer Token -->
      <div v-if="auth.type === 'bearer'" class="auth-form-group">
        <label>Token</label>
        <input
          type="text"
          :value="auth.bearerToken"
          @input="
            updateField(
              'bearerToken',
              ($event.target as HTMLInputElement).value,
            )
          "
          placeholder="Enter bearer token"
        />
      </div>

      <!-- Basic Auth -->
      <div v-if="auth.type === 'basic'" class="auth-form-group">
        <label>Username</label>
        <input
          type="text"
          :value="auth.basicUsername"
          @input="
            updateField(
              'basicUsername',
              ($event.target as HTMLInputElement).value,
            )
          "
          placeholder="Username"
        />
        <label>Password</label>
        <input
          type="password"
          :value="auth.basicPassword"
          @input="
            updateField(
              'basicPassword',
              ($event.target as HTMLInputElement).value,
            )
          "
          placeholder="Password"
        />
      </div>

      <!-- API Key -->
      <div v-if="auth.type === 'apiKey'" class="auth-form-group">
        <label>Key</label>
        <input
          type="text"
          :value="auth.apiKeyKey"
          @input="
            updateField('apiKeyKey', ($event.target as HTMLInputElement).value)
          "
          placeholder="Key (e.g. X-API-Key)"
        />
        <label>Value</label>
        <input
          type="text"
          :value="auth.apiKeyValue"
          @input="
            updateField(
              'apiKeyValue',
              ($event.target as HTMLInputElement).value,
            )
          "
          placeholder="Value"
        />
        <label>Add to</label>
        <select
          :value="auth.apiKeyAddTo"
          @change="
            updateField(
              'apiKeyAddTo',
              ($event.target as HTMLSelectElement).value,
            )
          "
        >
          <option value="header">Request Headers</option>
          <option value="queryParams">Query Params</option>
        </select>
      </div>

      <!-- OAuth 2.0 -->
      <div v-if="auth.type === 'oauth2'" class="auth-form-group">
        <label>Access Token</label>
        <input
          type="text"
          :value="auth.oauth2Token"
          @input="
            updateField(
              'oauth2Token',
              ($event.target as HTMLInputElement).value,
            )
          "
          placeholder="Enter access token"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.auth-panel {
  display: flex;
  height: 220px;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  background: var(--bg-dark);
}

.auth-sidebar {
  width: 160px;
  border-right: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  padding: 8px;
  gap: 4px;
}

.auth-sidebar .sidebar-item {
  padding: 8px 10px;
  font-size: 13px;
  color: var(--text-muted);
  cursor: pointer;
  border-radius: 4px;
  user-select: none;
}

.auth-sidebar .sidebar-item:hover {
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-main);
}

.auth-sidebar .sidebar-item.active {
  background: rgba(14, 99, 156, 0.2);
  color: var(--text-main);
}

.auth-content {
  flex: 1;
  padding: 16px;
  overflow-y: auto;
}

.auth-form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 400px;
}

.auth-form-group label {
  font-size: 12px;
  color: var(--text-muted);
}

.auth-form-group input,
.auth-form-group select {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 6px 10px;
  border-radius: 4px;
  font-size: 13px;
  outline: none;
}

.auth-form-group input:focus,
.auth-form-group select:focus {
  border-color: #0e639c;
}

.auth-desc {
  font-size: 13px;
  color: var(--text-muted);
  margin: 0;
}
</style>
