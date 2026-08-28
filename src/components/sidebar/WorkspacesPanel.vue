<script setup lang="ts">
import type { Workspace, SavedRequest } from "../../types/sidebar";

defineProps<{
  workspaces: Workspace[];
  activeWorkspaceId: string;
}>();

const emit = defineEmits<{
  (e: "select-workspace", id: string): void;
  (e: "create-workspace"): void;
  (e: "open-request", req: SavedRequest): void;
}>();
</script>

<template>
  <div class="panel-container">
    <div class="panel-header">
      <span class="panel-title">Workspaces</span>
      <button
        class="add-btn"
        title="New Workspace"
        @click="emit('create-workspace')"
      >
        + New
      </button>
    </div>

    <!-- Seletor de Workspace -->
    <div class="selector-box">
      <select
        :value="activeWorkspaceId"
        class="select-input"
        @change="
          emit('select-workspace', ($event.target as HTMLSelectElement).value)
        "
      >
        <option v-for="ws in workspaces" :key="ws.id" :value="ws.id">
          {{ ws.name }}
        </option>
      </select>
    </div>

    <!-- Lista de Requisições Salvas no Workspace Ativo -->
    <div class="panel-list">
      <div
        v-for="ws in workspaces.filter((w) => w.id === activeWorkspaceId)"
        :key="ws.id"
      >
        <div v-if="ws.requests.length === 0" class="empty-state">
          No requests saved in this workspace. Use the "Save Request" button in
          the request tab to save your requests here.
        </div>

        <div
          v-for="req in ws.requests"
          :key="req.id"
          class="request-item"
          @click="emit('open-request', req)"
        >
          <span class="method-badge" :class="req.method.toLowerCase()">
            {{ req.method }}
          </span>
          <span class="req-name" :title="req.name">{{ req.name }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.panel-container {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border-color);
}

.panel-title {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--text-muted);
}

.add-btn {
  background: #2d2d2d;
  border: 1px solid var(--border-color);
  color: var(--text-main);
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 4px;
  cursor: pointer;
}

.add-btn:hover {
  background: #383838;
}

.selector-box {
  padding: 8px 10px;
}

.select-input {
  width: 100%;
  background: #1e1e1e;
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 6px;
  border-radius: 4px;
  font-size: 12px;
  outline: none;
}

.panel-list {
  flex: 1;
  overflow-y: auto;
  padding: 4px 6px;
}

.empty-state {
  padding: 20px;
  text-align: center;
  font-size: 12px;
  color: var(--text-muted);
}

.request-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.15s;
}

.request-item:hover {
  background: #2a2d2e;
}

.method-badge {
  font-size: 10px;
  font-weight: bold;
}
.method-badge.get {
  color: #61afef;
}
.method-badge.post {
  color: #98c379;
}
.method-badge.put {
  color: #e5c07b;
}
.method-badge.delete {
  color: #e06c75;
}
.method-badge.patch {
  color: #d19a66;
}

.req-name {
  font-size: 12px;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
