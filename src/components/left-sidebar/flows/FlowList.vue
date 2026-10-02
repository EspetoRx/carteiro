<!-- src/components/sidebar/FlowList.vue -->
<script setup lang="ts">
import { ref } from "vue";
import type { Flow } from "../../../types/flow";
import type { Tab } from "../../../types/tab";
import { getCollectionColor } from "../../../utils/collectionColors";
import { useI18n } from "../../../i18n";

const { t } = useI18n();

const props = defineProps<{
  flows: Flow[];
  selectedFlowId: string | null;
  tabs?: Tab[];
  activeRun?: any;
  isRunning?: boolean;
}>();

const emit = defineEmits<{
  (e: "select", flowId: string): void;
  (e: "import"): void;
  (e: "create"): void;
  (e: "delete", flowId: string): void;
  (e: "close-tab", tabId: string): void;
}>();

const flowToDelete = ref<Flow | null>(null);
const showDeleteModal = ref(false);

function getFlowTab(flowId: string): Tab | undefined {
  if (!props.tabs) return undefined;
  return props.tabs.find((tab: any) => {
    return tab.flowId === flowId || tab.id === flowId;
  });
}

// Retorna a cor apenas se a aba estiver aberta
function getFlowTabColor(flowId: string): string {
  const tab: any = getFlowTab(flowId);
  if (!tab) return "";
  return getCollectionColor(tab.flowId || flowId);
}

function promptDelete(flow: Flow) {
  flowToDelete.value = flow;
  showDeleteModal.value = true;
}

function confirmDelete() {
  if (!flowToDelete.value) return;
  const flowId = flowToDelete.value.id;

  const tab = getFlowTab(flowId);
  if (tab) {
    emit("close-tab", tab.id);
  }

  emit("delete", flowId);
  closeDeleteModal();
}

function closeDeleteModal() {
  showDeleteModal.value = false;
  flowToDelete.value = null;
}
</script>

<template>
  <div class="flows-list-container">
    <div class="flows-list-header">
      <span class="flows-list-title">{{ t("flowList.title") }}</span>
      <div class="flows-header-actions">
        <button
          class="flow-action-button secondary"
          :title="t('flowList.import')"
          @click="$emit('import')"
        >
          📂
        </button>
        <button
          class="flow-action-button primary"
          :title="t('flowList.new')"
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
          <!-- O indicador só aparece se getFlowTab(flow.id) existir -->
          <span
            v-if="getFlowTab(flow.id)"
            class="flow-status-dot"
            :style="{ backgroundColor: getFlowTabColor(flow.id) }"
          ></span>
          <span class="flow-item-name">{{ flow.name }}</span>
        </div>

        <button
          class="flow-delete-icon-btn"
          :title="t('flowList.deleteFlow')"
          @click.stop="promptDelete(flow)"
        >
          ✕
        </button>
      </div>

      <div v-if="!flows || flows.length === 0" class="flows-empty-list">
        {{ t("flowList.empty") }}
      </div>
    </div>

    <!-- Modal de Confirmação de Exclusão -->
    <div
      v-if="showDeleteModal"
      class="flow-modal-overlay"
      @click.self="closeDeleteModal"
    >
      <div class="flow-modal-content">
        <h3>{{ t("flow.delete") }}</h3>
        <p>
          {{ t("modal.deleteFlowMessage", { name: flowToDelete?.name ?? "" }) }}
        </p>
        <div class="flow-modal-actions">
          <button class="flow-modal-btn secondary" @click="closeDeleteModal">
            {{ t("common.cancel") }}
          </button>
          <button class="flow-modal-btn danger" @click="confirmDelete">
            {{ t("common.delete") }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style>
@import "../../../styles/sidebar/flows-panel.css";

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

/* Estilos do Modal de Confirmação */
.flow-modal-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.flow-modal-content {
  background-color: #1e1e1e;
  border: 1px solid #333;
  border-radius: 6px;
  padding: 20px;
  width: 320px;
  max-width: 90%;
  color: #fff;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
}

.flow-modal-content h3 {
  margin-top: 0;
  margin-bottom: 10px;
  font-size: 16px;
  font-weight: 600;
}

.flow-modal-content p {
  margin-bottom: 20px;
  font-size: 14px;
  color: #ccc;
  word-break: break-word;
}

.flow-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.flow-modal-btn {
  padding: 6px 12px;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  border: none;
}

.flow-modal-btn.secondary {
  background-color: #333;
  color: #ccc;
}

.flow-modal-btn.secondary:hover {
  background-color: #444;
  color: #fff;
}

.flow-modal-btn.danger {
  background-color: #ef4444;
  color: #fff;
}

.flow-modal-btn.danger:hover {
  background-color: #dc2626;
}
</style>
