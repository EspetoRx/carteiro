<script setup lang="ts">
import type { HttpMethod } from "../types/http";
import UrlInput from "./common/UrlInput.vue"; // Ajuste o caminho conforme a localização do seu UrlInput

defineProps<{
  loading: boolean;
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
      placeholder="https://api.exemplo.com/v1/recurso"
      class="url-input-wrapper"
      @enter="$emit('send')"
    />

    <button :disabled="loading" class="send-btn" @click="$emit('send')">
      {{ loading ? "Sending..." : "Send" }}
    </button>
  </div>
</template>

<style scoped>
@import "./../styles/components/request-bar.css";
</style>
