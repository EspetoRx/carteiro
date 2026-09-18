<script setup lang="ts">
import { computed } from "vue";
import type { Environment } from "../../../types/sidebar";
import { useEnvironments } from "../../../composables/useEnvironments";

const props = defineProps<{
  environments: Environment[];
  activeEnvId: string;
}>();

const { addVariable, deleteVariable } = useEnvironments();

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
        <input type="checkbox" v-model="v.enabled" />
        <input
          type="text"
          placeholder="key"
          v-model="v.key"
          class="var-input"
        />
        <input
          type="text"
          placeholder="valor"
          v-model="v.value"
          class="var-input"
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
@import "./../../../styles/sidebar/environments/environment-variables.css";
</style>
