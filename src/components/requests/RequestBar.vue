<script setup lang="ts">
import type { HttpMethod } from "../../types/http";
import UrlInput from "../../components/common/UrlInput.vue"; // Ajuste o caminho conforme a localização do seu UrlInput

defineProps<{
  loading: boolean;
  variables?: Record<string, string>;
}>();

const method = defineModel<HttpMethod>("method", { default: "GET" });
const url = defineModel<string>("url", { default: "" });

defineEmits<{
  send: [];
}>();
</script>

<template>
  <div class="request-bar">
    <select v-model="method" :class="['method-select', method.toLowerCase()]">
      <option value="GET">GET</option>
      <option value="POST">POST</option>
      <option value="PUT">PUT</option>
      <option value="DELETE">DELETE</option>
      <option value="PATCH">PATCH</option>
    </select>

    <UrlInput
      v-model="url"
      :variables="variables"
      placeholder="https://api.exemplo.com/v1/recurso"
      class="url-input-wrapper"
      @enter="$emit('send')"
    />

    <button
      :disabled="loading"
      :class="['send-btn', { 'is-sending': loading }]"
      @click="$emit('send')"
    >
      <span class="send-btn__content">
        <span class="send-btn__label">{{
          loading ? "Sending..." : "Send"
        }}</span>
        <svg class="send-btn__icon" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M2.8 11.1 20.3 3.2c.7-.3 1.5.5 1.2 1.2L13.9 21.2a1.2 1.2 0 0 1-2.2-.1L10 14l-7.1-1.7a1.2 1.2 0 0 1 0-2.2Zm7.3 1.6 5.3 1.3-5.1 2.5-.2-3.8Z"
            fill="currentColor"
          />
        </svg>
      </span>
    </button>
  </div>
</template>

<style scoped>
@import "./../../styles/components/request-bar.css";
</style>
