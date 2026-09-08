<!-- src/components/sidebar/FlowList.vue -->
<script setup lang="ts">
import type { Flow } from "../../types/flow";
import type { Tab } from "../../types/tab";
import { getCollectionColor } from "../../utils/collectionColors";

const props = defineProps<{
  flows: Flow[];
  selectedFlowId: string | null;
  tabs?: Tab[];
  activeRun?: any;
  isRunning?: boolean;
}>();

defineEmits<{
  (e: "select", flowId: string): void;
  (e: "import"): void;
  (e: "create"): void;
  (e: "delete", flowId: string): void;
}>();

function getFlowTab(flowId: string): Tab | undefined {
  if (!props.tabs) return undefined;
  return props.tabs.find((tab: any) => {
    return tab.flowId === flowId || tab.id === flowId;
  });
}

function getFlowTabColor(flowId: string): string {
  const tab: any = getFlowTab(flowId);
  if (!tab) return "";

  // Logs detalhados para inspecionar os valores e descobrir qual regra está sendo aplicada
  console.log("--- [FlowList Debug] ---", {
    flowId,
    tabFound: tab,
    tabColorProp: tab.tabColor,
    tabFlowId: tab.flowId,
    tabId: tab.id,
    colorFromFlowId: tab.flowId ? getCollectionColor(tab.flowId) : null,
    colorFromId: getCollectionColor(tab.id),
    finalResult: tab.tabColor || getCollectionColor(tab.flowId || flowId),
  });

  return getCollectionColor(tab.flowId || flowId);
}
</script>

<template>
  <div class="flows-list-container">
    <div class="flows-list-header">
      <span class="flows-list-title">RUNS &amp; FLOWS</span>
      <div class="flows-header-actions">
        <button
          class="flow-action-button secondary"
          title="Import Flow"
          @click="$emit('import')"
        >
          📂
        </button>
        <button
          class="flow-action-button primary"
          title="New Flow"
          @click="$emit('create')"
        >
          +
        </button>
      </div>
    </div>

    <div class="flows-list-items">
      <div
        v-for="flow in flows"
        :key="flow.id"
        class="flow-list-item"
        :class="{ active: flow.id === selectedFlowId }"
        @click="$emit('select', flow.id)"
      >
        <div class="flow-item-left">
          <span
            class="flow-status-dot"
            :style="
              getFlowTabColor(flow.id)
                ? { backgroundColor: getFlowTabColor(flow.id) }
                : undefined
            "
          ></span>
          <span class="flow-item-name">{{ flow.name }}</span>
        </div>

        <button
          class="flow-delete-icon-btn"
          title="Delete flow"
          @click.stop="$emit('delete', flow.id)"
        >
          ✕
        </button>
      </div>

      <div v-if="!flows || flows.length === 0" class="flows-empty-list">
        No flows created yet.
      </div>
    </div>
  </div>
</template>

<style>
@import "../../styles/sidebar/flows-panel.css";

.flows-list-items {
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow-y: auto;
  padding: 4px;
}

.flow-list-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  cursor: pointer;
  border-left: 3px solid transparent;
  transition: background-color 0.15s ease;
  width: 100%;
  box-sizing: border-box;
}

.flow-item-left {
  display: flex;
  align-items: center;
  gap: 8px;
  overflow: hidden;
  flex: 1;
  min-width: 0;
}

.flow-item-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
}

.flow-delete-icon-btn {
  background: transparent;
  border: none;
  cursor: pointer;
  opacity: 0.7;
  font-size: 12px;
  font-weight: bold;
  padding: 4px 8px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: inherit;
}

.flow-delete-icon-btn:hover {
  opacity: 1;
  background-color: rgba(239, 68, 68, 0.15);
  color: #ef4444;
}
</style>
