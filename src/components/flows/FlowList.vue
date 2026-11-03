<!-- src/components/sidebar/FlowList.vue -->
<script setup lang="ts">
import { ref } from "vue";
import { useTreeKeyboard } from "../../composables/common/useTreeKeyboard";
import type { Flow, FlowRun } from "../../types/flows/flow";
import type { Tab } from "../../types/app/tab";
import { getCollectionColor } from "../../utils/workspaces/collectionColors";
import { useI18n } from "../../i18n";
import {
  PhDownload,
  PhPlay,
  PhPlus,
  PhTrash,
  PhX,
} from "@phosphor-icons/vue";

const { t } = useI18n();
const navigationRoot = ref<HTMLElement | null>(null);
useTreeKeyboard(navigationRoot);

const props = defineProps<{
  flows: Flow[];
  selectedFlowId: string | null;
  tabs?: Tab[];
  activeRun?: FlowRun;
  isRunning?: boolean;
  showStatusIndicator?: boolean;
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
  return props.tabs.find((tab) => {
    return tab.flowId === flowId || tab.id === flowId;
  });
}

// Retorna a cor apenas se a aba estiver aberta
function getFlowTabColor(flowId: string): string {
  const tab = getFlowTab(flowId);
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
  <div
    ref="navigationRoot"
    id="flows-left-panel"
    class="flows-list-container"
    role="region"
    :aria-label="t('flowList.title')"
  >
    <div class="flows-list-header">
      <span class="panel-title">
        <span class="linha-alinhada text-title"
          ><PhPlay :size="20" weight="bold"></PhPlay>
          <span class="flows-list-title">{{ t("flowList.title") }}</span></span
        ></span
      >

      <div class="flows-header-actions">
        <button
          class="flow-action-button secondary"
          :title="t('flowList.import')"
          @click="$emit('import')"
        >
          <PhDownload :size="18" weight="regular"></PhDownload>
        </button>
        <button
          class="flow-action-button primary"
          :title="t('flowList.new')"
          @click="$emit('create')"
        >
          <PhPlus :size="18" weight="regular"></PhPlus>
        </button>
      </div>
    </div>

    <div class="flows-list-items">
      <div
        v-for="flow in flows"
        :key="flow.id"
        :id="`flow-list-item-${flow.id}`"
        :data-flow-id="flow.id"
        class="flow-list-item"
        role="group"
        data-navigation-item tabindex="-1"
        :aria-label="flow.name"
        :class="{ active: flow.id === selectedFlowId }"
        @click="$emit('select', flow.id)"
      >
        <div class="flow-item-left">
          <span
            v-if="props.showStatusIndicator && getFlowTab(flow.id)"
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
          <PhTrash :size="14" aria-hidden="true" />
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
        <button
          class="base-modal-close"
          type="button"
          :aria-label="t('common.close')"
          :title="t('common.close')"
          @click="closeDeleteModal"
        >
          <PhX :size="16" aria-hidden="true" />
        </button>
        <h3>{{ t("flow.delete") }}</h3>
        <p>
          {{ t("modal.deleteFlowMessage", { name: flowToDelete?.name ?? "" }) }}
        </p>
        <div class="flow-modal-actions">
          <button class="flow-modal-btn secondary" @click="closeDeleteModal">
            <PhX :size="16" aria-hidden="true" />
            {{ t("common.cancel") }}
          </button>
          <button class="flow-modal-btn danger" @click="confirmDelete">
            <PhTrash :size="16" aria-hidden="true" />
            {{ t("common.delete") }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style src="../../styles/flows/flows-panel.css"></style>
