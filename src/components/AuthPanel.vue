<script setup lang="ts">
import { ref } from "vue";
import type { AuthConfig } from "../types/http";
import UrlInput from "../components/common/UrlInput.vue";

const showPassword = ref(false);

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

  auth.value = {
    ...current,
    [field]: value,
  };
}

function setType(newType: AuthConfig["type"]) {
  updateField("type", newType);
}

function toggleShowPassword() {
  showPassword.value = !showPassword.value;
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
        <UrlInput
          :model-value="auth.bearerToken || ''"
          placeholder="Enter bearer token"
          @update:model-value="updateField('bearerToken', $event)"
        />
      </div>

      <!-- Basic Auth -->
      <div v-if="auth.type === 'basic'" class="auth-form-group">
        <label>Username</label>
        <UrlInput
          :model-value="auth.basicUsername || ''"
          placeholder="Username"
          @update:model-value="updateField('basicUsername', $event)"
        />
        <label>Password</label>
        <div class="password-wrapper">
          <UrlInput
            :model-value="auth.basicPassword || ''"
            :type="showPassword ? 'text' : 'password'"
            placeholder="Password"
            @update:model-value="updateField('basicPassword', $event)"
          />
          <button
            type="button"
            class="toggle-password-btn"
            :title="showPassword ? 'Hide password' : 'Show password'"
            @click="toggleShowPassword"
          >
            <!-- Ícone de olho (oculto / visível) -->
            <svg
              v-if="!showPassword"
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            <svg
              v-else
              xmlns="http://www.w3.org/2000/svg"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
              <path
                d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"
              />
              <path
                d="M6.61 6.61A13.52 13.52 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"
              />
              <line x1="2" x2="22" y1="2" y2="22" />
            </svg>
          </button>
        </div>
      </div>

      <!-- API Key -->
      <div v-if="auth.type === 'apiKey'" class="auth-form-group">
        <label>Key</label>
        <UrlInput
          :model-value="auth.apiKeyKey || ''"
          placeholder="Key (e.g. X-API-Key)"
          @update:model-value="updateField('apiKeyKey', $event)"
        />
        <label>Value</label>
        <UrlInput
          :model-value="auth.apiKeyValue || ''"
          placeholder="Value"
          @update:model-value="updateField('apiKeyValue', $event)"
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
        <UrlInput
          :model-value="auth.oauth2Token || ''"
          placeholder="Enter access token"
          @update:model-value="updateField('oauth2Token', $event)"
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

.auth-form-group select {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 6px 10px;
  border-radius: 4px;
  font-size: 13px;
  outline: none;
}

.auth-form-group select:focus {
  border-color: #0e639c;
}

/* Integração do UrlInput nos campos de Auth */
.auth-form-group :deep(.url-input-container) {
  height: 30px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 4px;
}

.auth-form-group :deep(.url-input-container:focus-within) {
  border-color: #0e639c;
}

/* Wrapper para o campo de senha + botão de visibilidade */
.password-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
}

.password-wrapper :deep(.real-input),
.password-wrapper :deep(.input-backdrop) {
  padding-right: 28px;
}

.toggle-password-btn {
  position: absolute;
  right: 6px;
  background: transparent;
  border: none;
  color: var(--text-muted, #888);
  cursor: pointer;
  padding: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 3px;
  z-index: 2;
  transition: color 0.15s ease;
}

.toggle-password-btn:hover {
  color: var(--text-main, #ffffff);
}

.auth-desc {
  font-size: 13px;
  color: var(--text-muted);
  margin: 0;
}
</style>
