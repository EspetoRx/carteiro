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
.request-bar {
  display: flex;
  gap: 8px;
  background: #252526;
  padding: 8px;
  border-radius: 6px;
  border: 1px solid #3c3c3c;
  align-items: center;
}

.method-select {
  background: #333333;
  color: #f3f3f3;
  border: 1px solid #454545;
  padding: 0 12px;
  height: 35px;
  border-radius: 4px;
  font-weight: 700;
  cursor: pointer;
}
.method-select.get {
  color: #61afef;
}
.method-select.post {
  color: #98c379;
}
.method-select.put {
  color: #d19a66;
}
.method-select.delete {
  color: #e06c75;
}
.method-select.patch {
  color: #e5c07b;
}

.url-input-wrapper {
  flex: 1;
  height: 35px;
}

.send-btn {
  background: #0e639c;
  color: #ffffff;
  border: none;
  padding: 0 20px;
  height: 35px;
  border-radius: 4px;
  font-weight: 600;
  cursor: pointer;
}
.send-btn:hover {
  background: #1177bb;
}
.send-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
