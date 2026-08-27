<script setup lang="ts">
import type { HttpMethod } from "../types/http";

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

    <input
      v-model="url"
      type="text"
      placeholder="https://api.exemplo.com/v1/recurso"
      class="url-input"
      @keyup.enter="$emit('send')"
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
}
.method-select {
  background: #333333;
  color: #f3f3f3;
  border: 1px solid #454545;
  padding: 8px 12px;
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

.url-input {
  flex: 1;
  background: #1e1e1e;
  border: 1px solid #3c3c3c;
  color: #e0e0e0;
  padding: 8px 12px;
  border-radius: 4px;
  font-family: monospace;
}
.url-input:focus {
  outline: 1px solid #0e639c;
}
.send-btn {
  background: #0e639c;
  color: #ffffff;
  border: none;
  padding: 8px 20px;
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
