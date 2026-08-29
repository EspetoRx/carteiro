<script setup lang="ts">
import { computed } from "vue";
import type { Environment } from "../../types/sidebar";
import { useEnvironments } from "../../composables/useEnvironments";

const props = defineProps<{
  environments: Environment[];
  activeEnvId: string;
}>();

const { addVariable, updateVariable, deleteVariable } = useEnvironments();

const activeEnvironment = computed(() =>
  props.environments.find((e) => e.id === props.activeEnvId),
);
</script>

<template>
  <div class="panel-list">
    <template v-if="activeEnvironment">
      <div class="vars-header">
        <span></span>
        <span>VARIABLE</span>
        <span>VALUE</span>
        <span></span>
      </div>

      <div v-for="v in activeEnvironment.variables" :key="v.id" class="var-row">
        <input
          type="checkbox"
          :checked="v.enabled"
          @change="
            updateVariable(
              activeEnvironment.id,
              v.id,
              v.key,
              v.value,
              ($event.target as HTMLInputElement).checked,
            )
          "
        />
        <input
          type="text"
          placeholder="key"
          :value="v.key"
          class="var-input"
          @input="
            updateVariable(
              activeEnvironment.id,
              v.id,
              ($event.target as HTMLInputElement).value,
              v.value,
              v.enabled,
            )
          "
        />
        <input
          type="text"
          placeholder="valor"
          :value="v.value"
          class="var-input"
          @input="
            updateVariable(
              activeEnvironment.id,
              v.id,
              v.key,
              ($event.target as HTMLInputElement).value,
              v.enabled,
            )
          "
        />
        <button
          class="remove-var-btn"
          title="Remover Variável"
          @click="deleteVariable(activeEnvironment.id, v.id)"
        >
          ✕
        </button>
      </div>

      <button class="add-var-btn" @click="addVariable(activeEnvironment.id)">
        + Add Variable
      </button>
    </template>

    <div v-else class="empty-state">
      Select an environment to view and manage its variables. You can also set a
      base URL for this environment using the
      <code v-pre>{{ baseUrl }}</code
      >.
    </div>
  </div>
</template>

<style scoped>
.panel-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.vars-header {
  display: grid;
  grid-template-columns: 20px 1fr 1fr 20px;
  gap: 6px;
  font-size: 10px;
  font-weight: bold;
  color: var(--text-muted);
  padding-bottom: 4px;
  border-bottom: 1px solid var(--border-color);
}
.var-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.var-input {
  flex: 1;
  min-width: 0;
  background: #1e1e1e;
  border: 1px solid var(--border-color);
  color: var(--text-main);
  padding: 4px 6px;
  border-radius: 4px;
  font-size: 11px;
}
.remove-var-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 10px;
}
.remove-var-btn:hover {
  color: #e06c75;
}
.add-var-btn {
  background: transparent;
  border: 1px dashed var(--border-color);
  color: var(--text-muted);
  font-size: 11px;
  padding: 6px;
  border-radius: 4px;
  cursor: pointer;
  margin-top: 6px;
}
.add-var-btn:hover {
  border-color: #0e639c;
  color: var(--text-main);
}
.empty-state {
  padding: 20px;
  text-align: center;
  font-size: 12px;
  color: var(--text-muted);
}
</style>
