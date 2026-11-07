<script setup lang="ts">
import type { AuthType } from "../../types/requests/http";

defineProps<{ selectedType: AuthType }>();
const emit = defineEmits<{ select: [type: AuthType] }>();

const authTypes: Array<{ type: AuthType; label: string }> = [
  { type: "none", label: "No Auth" },
  { type: "bearer", label: "******" },
  { type: "jwtBearer", label: "JWT ******" },
  { type: "basic", label: "Basic Auth" },
  { type: "apiKey", label: "API Key" },
  { type: "oauth2", label: "OAuth 2.0" },
  { type: "digest", label: "Digest Auth" },
  { type: "oauth1", label: "OAuth 1.0" },
  { type: "hawk", label: "Hawk Authentication" },
  { type: "awsSignature", label: "AWS Signature" },
  { type: "ntlm", label: "NTLM Authentication [Beta]" },
  { type: "edgegrid", label: "Akamai EdgeGrid" },
];
</script>

<template>
  <div class="auth-sidebar">
    <div
      v-for="item in authTypes"
      :key="item.type"
      class="sidebar-item"
      :class="{ active: selectedType === item.type }"
      @click="emit('select', item.type)"
    >
      {{ item.label }}
    </div>
  </div>
</template>
