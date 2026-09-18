<!-- src/components/sidebar/workspaces/WorkspaceItem.vue -->
<script setup lang="ts">
import type { SavedRequest, Workspace } from "../../../types/sidebar";

defineProps<{
  request: SavedRequest;
  workspace: Workspace;
  isRoot?: boolean;
  parentId: string | null;
  activeRequestId?: string | null;
  requestIndex?: number;
  requestCount?: number;
  isOpen?: boolean;
  canPasteRequest?: boolean;
}>();

const emit = defineEmits<{
  (e: "open-request", req: SavedRequest): void;
  (e: "delete-request", payload: { requestId: string; name: string }): void;
  // ... outros emits necessários
}>();
</script>

<template>
  <div
    class="workspace-item"
    :class="{ 'is-open': isOpen }"
    @click="emit('open-request', request)"
  >
    <span class="method-badge" :class="request.method.toLowerCase()">
      {{ request.method }}
    </span>

    <span class="req-name" :title="request.name">{{ request.name }}</span>

    <!-- Indicador visual de aba aberta -->
    <span v-if="isOpen" class="open-tab-indicator" title="Aba aberta"></span>

    <button
      class="tiny-btn danger req-delete"
      title="Delete Request"
      @click.stop="
        emit('delete-request', { requestId: request.id, name: request.name })
      "
    >
      ×
    </button>
  </div>
</template>

<style scoped>
.request-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 4px;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  transition: background 0.15s;
  height: 19px;
}

.request-item:hover {
  background: #2a2d2e;
}

.request-item.active {
  background: #37373d;
  border-left: 3px solid #3b82f6;
  background-color: rgba(255, 255, 255, 0.06);
  border-top-left-radius: 3px;
  border-bottom-left-radius: 3px;
}

.req-delete {
  display: none;
  margin-left: auto;
}

.request-item:hover .req-delete {
  display: inline-block;
}

.tiny-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 12px;
  cursor: pointer;
  padding: 0 4px;
  border-radius: 3px;
}

.tiny-btn.danger:hover {
  color: #e06c75;
}

.method-badge {
  font-size: 10px;
  font-weight: bold;
}
.method-badge.small {
  font-size: 8px;
  width: 32px;
  text-align: right;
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
  flex: 1;
}

.collection-indicator {
  width: 6px;
  height: 6px;
  background-color: #61afef;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 0 4px rgba(97, 175, 239, 0.6);
}

.context-menu-subsection {
  display: flex;
  flex-direction: column;
}

.context-menu-submenu {
  display: flex;
  flex-direction: column;
  padding-left: 12px;
  border-left: 1px solid rgba(255, 255, 255, 0.08);
  margin-left: 8px;
  margin-top: 2px;
  max-height: 220px;
  overflow-y: auto;
  overflow-x: hidden;
  padding-right: 4px;
}

.submenu-item {
  padding-left: 8px;
  font-size: 11px;
}

.collection-context-menu {
  position: fixed;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  min-width: 170px;
  max-height: calc(100vh - 16px);
  background: #1f1f1f;
  border: 1px solid #3a3a3a;
  border-radius: 8px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
  overflow-y: auto;
  overflow-x: hidden;
}

.context-menu-item {
  background: transparent;
  color: #e7e7e7;
  border: none;
  text-align: left;
  padding: 8px 12px;
  font-size: 12px;
  cursor: pointer;
}

.context-menu-item:hover {
  background: #2b2b2b;
}

.context-menu-item.danger {
  color: #f4a5ad;
}

.context-menu-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.context-menu-icon {
  display: inline-flex;
  width: 14px;
  justify-content: center;
  font-size: 12px;
}

.workspace-item.is-open {
  background-color: rgba(255, 255, 255, 0.04);
  color: #fff;
}

.workspace-item.is-open .req-name {
  font-weight: 500;
}

.open-tab-indicator {
  width: 6px;
  height: 6px;
  background-color: var(--accent-color, #0e639c);
  border-radius: 50%;
  margin-left: auto;
  margin-right: 6px;
  flex-shrink: 0;
}
</style>
