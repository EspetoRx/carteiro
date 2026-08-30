<script setup lang="ts">
import type { SavedRequest } from "../../../types/sidebar";
import { getCollectionColor } from "../../../utils/collectionColors";

const props = defineProps<{
  request: SavedRequest;
  isRoot?: boolean;
  isOpen?: boolean;
  parentId?: string | null;
  dropIndicator?: {
    type: "folder" | "request";
    parentId: string | null;
    targetId: string | null;
    position: "before" | "after";
  } | null;
}>();

const indicatorColor = getCollectionColor(props.request.id);

const emit = defineEmits<{
  (e: "open-request", req: SavedRequest): void;
  (e: "delete-request", payload: { requestId: string; name: string }): void;
  (
    e: "drag-start",
    payload: {
      type: "folder" | "request";
      id: string;
      parentId: string | null;
    },
  ): void;
  (
    e: "drag-over",
    payload: {
      type: "folder" | "request";
      id: string | null;
      parentId: string | null;
      position: "before" | "after";
    },
  ): void;
  (
    e: "drop-target",
    payload: {
      type: "folder" | "request";
      id: string | null;
      parentId: string | null;
      position: "before" | "after";
    },
  ): void;
  (e: "clear-drop"): void;
}>();
</script>

<template>
  <div
    class="request-item"
    :class="{
      'root-req': isRoot,
      'drop-target-before':
        dropIndicator?.targetId === request.id &&
        dropIndicator.position === 'before',
      'drop-target-after':
        dropIndicator?.targetId === request.id &&
        dropIndicator.position === 'after',
    }"
    draggable="true"
    @dragstart="
      emit('drag-start', {
        type: 'request',
        id: request.id,
        parentId: parentId ?? null,
      })
    "
    @dragover.prevent="
      emit('drag-over', {
        type: 'request',
        id: request.id,
        parentId: parentId ?? null,
        position: 'after',
      })
    "
    @drop.prevent="
      emit('drop-target', {
        type: 'request',
        id: request.id,
        parentId: parentId ?? null,
        position: 'after',
      })
    "
    @dragleave="emit('clear-drop')"
    @click="emit('open-request', request)"
  >
    <span
      v-if="isOpen"
      class="collection-indicator"
      :style="{
        backgroundColor: indicatorColor,
        boxShadow: `0 0 6px ${indicatorColor}`,
      }"
      title="Requisição aberta em aba"
    ></span>

    <span class="method-badge" :class="request.method.toLowerCase()">
      {{ request.method }}
    </span>
    <span class="req-name" :title="request.name">{{ request.name }}</span>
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
  padding: 5px 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.15s;
}

.request-item:hover {
  background: #2a2d2e;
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

.request-item.drop-target-before,
.request-item.drop-target-after {
  position: relative;
}

.request-item.drop-target-before::before,
.request-item.drop-target-after::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  height: 2px;
  background: #3b82f6;
  border-radius: 999px;
  z-index: 2;
}

.request-item.drop-target-before::before {
  top: -2px;
}

.request-item.drop-target-after::after {
  bottom: -2px;
}
</style>
