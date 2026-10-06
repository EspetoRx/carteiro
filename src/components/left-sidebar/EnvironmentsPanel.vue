<!-- src/components/left-sidebar/EnvironmentsPanel.vue -->
<script setup lang="ts">
import type { Environment } from "../../types/sidebar";
import { useEnvironments } from "../../composables/useEnvironments";
import EnvironmentHeader from "./environments/EnvironmentHeader.vue";
import EnvironmentVariablesList from "./environments/EnvironmentVariablesList.vue";
import { ref } from "vue";
import { PhArrowsOutSimple, PhArrowsInSimple } from "@phosphor-icons/vue";

defineProps<{
  environments?: Environment[];
  activeEnvId?: string;
}>();

const emit = defineEmits<{
  (e: "select-env", id: string): void;
}>();

const { environments, activeEnvId } = useEnvironments();

function handleSelectEnv(id: string) {
  activeEnvId.value = id;
  emit("select-env", id);
}

const isAddVariableTouched = ref(false);
const isExpanded = ref(false);

function handleAddVariable() {
  isAddVariableTouched.value = true;
  setTimeout(() => {
    isAddVariableTouched.value = false;
  }, 100);
}

function toggleExpand() {
  isExpanded.value = !isExpanded.value;
}
</script>

<template>
  <div class="panel-container" :class="{ 'expanded-overlay': isExpanded }">
    <div class="panel-top-bar">
      <EnvironmentHeader @add-variable="handleAddVariable" />
      <button
        class="expand-toggle-btn action-btn"
        :title="isExpanded ? 'Recolher área' : 'Expandir área de variáveis'"
        @click="toggleExpand"
      >
        <PhArrowsInSimple v-if="isExpanded" :size="18" weight="regular" />
        <PhArrowsOutSimple v-else :size="18" weight="regular" />
      </button>
    </div>

    <EnvironmentVariablesList
      :environments="environments"
      :active-env-id="activeEnvId"
      :dispatch-add-variable="isAddVariableTouched"
    />
  </div>
</template>

<style scoped>
.panel-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  position: relative;
  transition: all 0.2s ease-in-out;
}

.panel-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--border-color, #2b2b2b);
}

.panel-top-bar :deep(.panel-header) {
  flex: 1;
  border-bottom: none;
}

.expand-toggle-btn {
  background: var(--text-main, #fff);
  border: none;
  color: var(--text-muted, #888);
  cursor: pointer;
  padding: 6px 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    color 0.15s,
    background-color 0.15s;
}

.expand-toggle-btn:hover {
  color: var(--text-main, #fff);
  background-color: var(--bg-hover, rgba(255, 255, 255, 0.05));
}

/* FIX: position: fixed garante que cubra a área principal da aplicação */
.panel-container.expanded-overlay {
  position: fixed;
  top: 50px; /* Mantém o AppHeader visível se desejar; mude para 0px se quiser cobrir a janela toda */
  bottom: 24px; /* Preserva a AppStatusBar no rodapé */
  left: 48px; /* Fica logo ao lado da barra de ícones da LeftSidebar */
  right: 0;
  width: auto;
  height: auto;
  z-index: 9999;
  background-color: var(--bg-secondary, #1e1e1e);
  border-left: #1e1e1e 1px solid;
}

.action-btn {
  background: transparent;
  border: none;
  color: var(--text-muted, #aaa);
  cursor: pointer;
  font-size: 13px;
  padding: 2px 6px;
  border-radius: 3px;
}
.action-btn {
  color: var(--text-main);
  font-size: 14px;
  padding: 2px 6px;
  border-radius: 4px;
}
.action-btn:hover {
  background: #2a2d2e;
  color: var(--text-main);
}
html[data-theme="light"] .action-btn:hover {
  background: #e9eef2 !important;
  color: var(--text-main) !important;
}
</style>
