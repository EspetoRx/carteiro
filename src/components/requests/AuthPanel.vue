<script setup lang="ts">
import { ref } from "vue";
import type { AuthConfig } from "../../types/requests/http";
import { isDesktopRuntime } from "../../utils/requests/httpTransport";
import UrlInput from "../../components/common/UrlInput.vue";
import { PhEye, PhEyeSlash } from "@phosphor-icons/vue";

const showPassword = ref(false);
const isDesktop = isDesktopRuntime();
defineProps<{ variables?: Record<string, string> }>();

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
        :class="{ active: auth.type === 'jwtBearer' }"
        @click="setType('jwtBearer')"
      >
        JWT Bearer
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
      <div
        class="sidebar-item"
        :class="{ active: auth.type === 'digest' }"
        @click="setType('digest')"
      >
        Digest Auth
      </div>
      <div
        class="sidebar-item"
        :class="{ active: auth.type === 'oauth1' }"
        @click="setType('oauth1')"
      >
        OAuth 1.0
      </div>
      <div
        class="sidebar-item"
        :class="{ active: auth.type === 'hawk' }"
        @click="setType('hawk')"
      >
        Hawk Authentication
      </div>
      <div
        class="sidebar-item"
        :class="{ active: auth.type === 'awsSignature' }"
        @click="setType('awsSignature')"
      >
        AWS Signature
      </div>
      <div
        class="sidebar-item"
        :class="{ active: auth.type === 'ntlm' }"
        @click="setType('ntlm')"
      >
        NTLM Authentication [Beta]
      </div>
      <div
        class="sidebar-item"
        :class="{ active: auth.type === 'edgegrid' }"
        @click="setType('edgegrid')"
      >
        Akamai EdgeGrid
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
          :variables="variables"
          placeholder="Enter bearer token"
          @update:model-value="updateField('bearerToken', $event)"
        />
      </div>

      <div v-if="auth.type === 'jwtBearer'" class="auth-form-group">
        <label>JWT Token</label>
        <UrlInput
          :model-value="auth.jwtToken || ''"
          :variables="variables"
          placeholder="eyJ..."
          @update:model-value="updateField('jwtToken', $event)"
        />
      </div>

      <!-- Basic Auth -->
      <div v-if="auth.type === 'basic'" class="auth-form-group">
        <label>Username</label>
        <UrlInput
          :model-value="auth.basicUsername || ''"
          :variables="variables"
          placeholder="Username"
          @update:model-value="updateField('basicUsername', $event)"
        />
        <label>Password</label>
        <div class="password-wrapper">
          <UrlInput
            :model-value="auth.basicPassword || ''"
            :variables="variables"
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
            <PhEye :size="16" weight="bold" v-if="!showPassword"></PhEye>
            <PhEyeSlash :size="16" v-else weight="bold"></PhEyeSlash>
          </button>
        </div>
      </div>

      <!-- API Key -->
      <div v-if="auth.type === 'apiKey'" class="auth-form-group">
        <label>Key</label>
        <UrlInput
          :model-value="auth.apiKeyKey || ''"
          :variables="variables"
          placeholder="Key (e.g. X-API-Key)"
          @update:model-value="updateField('apiKeyKey', $event)"
        />
        <label>Value</label>
        <UrlInput
          :model-value="auth.apiKeyValue || ''"
          :variables="variables"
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
          :variables="variables"
          placeholder="Enter access token"
          @update:model-value="updateField('oauth2Token', $event)"
        />
      </div>

      <div v-if="auth.type === 'digest'" class="auth-form-group">
        <label>Username</label>
        <UrlInput
          :model-value="auth.digestUsername || ''"
          :variables="variables"
          @update:model-value="updateField('digestUsername', $event)"
        />
        <label>Password</label>
        <UrlInput
          :model-value="auth.digestPassword || ''"
          :variables="variables"
          type="password"
          @update:model-value="updateField('digestPassword', $event)"
        />
        <p class="auth-desc">
          Digest requires a server challenge (401) before the Authorization
          header can be generated.
        </p>
      </div>

      <div v-if="auth.type === 'oauth1'" class="auth-form-group">
        <label>Consumer Key</label>
        <UrlInput
          :model-value="auth.oauth1ConsumerKey || ''"
          :variables="variables"
          @update:model-value="updateField('oauth1ConsumerKey', $event)"
        />
        <label>Consumer Secret</label>
        <UrlInput
          :model-value="auth.oauth1ConsumerSecret || ''"
          :variables="variables"
          type="password"
          @update:model-value="updateField('oauth1ConsumerSecret', $event)"
        />
        <label>Token</label>
        <UrlInput
          :model-value="auth.oauth1Token || ''"
          :variables="variables"
          @update:model-value="updateField('oauth1Token', $event)"
        />
        <label>Token Secret</label>
        <UrlInput
          :model-value="auth.oauth1TokenSecret || ''"
          :variables="variables"
          type="password"
          @update:model-value="updateField('oauth1TokenSecret', $event)"
        />
        <label>Signature Method</label>
        <select
          :value="auth.oauth1SignatureMethod || 'HMAC-SHA1'"
          @change="updateField('oauth1SignatureMethod', ($event.target as HTMLSelectElement).value)"
        >
          <option value="HMAC-SHA1">HMAC-SHA1</option>
          <option value="HMAC-SHA256">HMAC-SHA256</option>
        </select>
        <p class="auth-desc">
          Consumer Key and Secret are required. Token and Token Secret are required together.
        </p>
      </div>

      <div v-if="auth.type === 'hawk'" class="auth-form-group">
        <label>Hawk ID</label>
        <UrlInput
          :model-value="auth.hawkId || ''"
          :variables="variables"
          @update:model-value="updateField('hawkId', $event)"
        />
        <label>Hawk Key</label>
        <UrlInput
          :model-value="auth.hawkKey || ''"
          :variables="variables"
          type="password"
          @update:model-value="updateField('hawkKey', $event)"
        />
        <label>Ext (optional)</label>
        <UrlInput
          :model-value="auth.hawkExt || ''"
          :variables="variables"
          @update:model-value="updateField('hawkExt', $event)"
        />
        <label>Hash Algorithm</label>
        <select
          :value="auth.hawkAlgorithm || 'sha256'"
          @change="updateField('hawkAlgorithm', ($event.target as HTMLSelectElement).value)"
        >
          <option value="sha256">SHA-256</option>
          <option value="sha1">SHA-1</option>
        </select>
        <p class="auth-desc">The request payload is included in the Hawk payload hash.</p>
      </div>

      <div v-if="auth.type === 'awsSignature'" class="auth-form-group">
        <label>Access Key ID</label>
        <UrlInput
          :model-value="auth.awsAccessKeyId || ''"
          :variables="variables"
          @update:model-value="updateField('awsAccessKeyId', $event)"
        />
        <label>Secret Access Key</label>
        <UrlInput
          :model-value="auth.awsSecretAccessKey || ''"
          :variables="variables"
          type="password"
          @update:model-value="updateField('awsSecretAccessKey', $event)"
        />
        <label>Region</label>
        <UrlInput
          :model-value="auth.awsRegion || ''"
          :variables="variables"
          placeholder="us-east-1"
          @update:model-value="updateField('awsRegion', $event)"
        />
        <label>Service</label>
        <UrlInput
          :model-value="auth.awsService || ''"
          :variables="variables"
          placeholder="execute-api"
          @update:model-value="updateField('awsService', $event)"
        />
        <label>Session Token (optional)</label>
        <UrlInput
          :model-value="auth.awsSessionToken || ''"
          :variables="variables"
          type="password"
          @update:model-value="updateField('awsSessionToken', $event)"
        />
        <p class="auth-desc">
          Access Key ID, Secret Access Key, Region and Service are required.
        </p>
      </div>

      <div v-if="auth.type === 'ntlm'" class="auth-form-group">
        <label>Username</label>
        <UrlInput
          :model-value="auth.ntlmUsername || ''"
          :variables="variables"
          @update:model-value="updateField('ntlmUsername', $event)"
        />
        <label>Password</label>
        <UrlInput
          :model-value="auth.ntlmPassword || ''"
          :variables="variables"
          type="password"
          @update:model-value="updateField('ntlmPassword', $event)"
        />
        <label>Domain (optional)</label>
        <UrlInput
          :model-value="auth.ntlmDomain || ''"
          :variables="variables"
          @update:model-value="updateField('ntlmDomain', $event)"
        />
        <label>Workstation (optional)</label>
        <UrlInput
          :model-value="auth.ntlmWorkstation || ''"
          :variables="variables"
          @update:model-value="updateField('ntlmWorkstation', $event)"
        />
        <p class="auth-desc auth-warning">
          {{
            isDesktop
              ? "NTLM is not yet supported by the desktop HTTP transport."
              : "NTLM is unavailable on the Web because browsers do not expose the server challenge needed for negotiation."
          }}
        </p>
      </div>

      <div v-if="auth.type === 'edgegrid'" class="auth-form-group">
        <label>Client Token</label>
        <UrlInput
          :model-value="auth.edgegridClientToken || ''"
          :variables="variables"
          @update:model-value="updateField('edgegridClientToken', $event)"
        />
        <label>Client Secret</label>
        <UrlInput
          :model-value="auth.edgegridClientSecret || ''"
          :variables="variables"
          type="password"
          @update:model-value="updateField('edgegridClientSecret', $event)"
        />
        <label>Access Token</label>
        <UrlInput
          :model-value="auth.edgegridAccessToken || ''"
          :variables="variables"
          @update:model-value="updateField('edgegridAccessToken', $event)"
        />
        <p class="auth-desc">
          The Client Secret must be Base64 encoded. All three credentials are required.
        </p>
      </div>
    </div>
  </div>
</template>

<style scoped src="../../styles/requests/auth-panel.css"></style>
