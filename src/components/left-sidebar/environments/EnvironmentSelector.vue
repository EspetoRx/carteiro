<!-- src/components/environments/EnvironmentSelector.vue -->
<script setup lang="ts">
import type { Environment } from "../../../types/sidebar";
import { useEnvironments } from "../../../composables/useEnvironments";
import { useFileOperations } from "../../../composables/useFileOperations";

const props = defineProps<{
  environments: Environment[];
  activeEnvId: string;
}>();

const emit = defineEmits<{
  (e: "select-env", id: string): void;
}>();

const { deleteEnvironment } = useEnvironments();
const { exportEnvironmentToFile } = useFileOperations();

async function handleExport() {
  const currentEnv = props.environments.find(
    (e) => String(e.id) === String(props.activeEnvId),
  );
  if (currentEnv) {
    await exportEnvironmentToFile(currentEnv);
  }
}
</script>

<template>
  <div class="selector-box">
    <select
      :value="activeEnvId"
      class="select-input"
      @change="emit('select-env', ($event.target as HTMLSelectElement).value)"
    >
      <option value="">Default (Global)</option>
      <option v-for="env in environments" :key="env.id" :value="env.id">
        {{ env.name }}
      </option>
    </select>

    <button
      v-if="activeEnvId"
      class="icon-action-btn"
      title="Export Environment to Json File"
      @click="handleExport"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
      >
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
        <polyline points="17 8 12 3 7 8"></polyline>
        <line x1="12" y1="3" x2="12" y2="15"></line>
      </svg>
    </button>

    <button
      v-if="activeEnvId"
      class="delete-env-btn"
      title="Delete Environment"
      @click="deleteEnvironment(activeEnvId)"
    >
      ✕
    </button>
  </div>
</template>

<style scoped>
@import "./../../../styles/sidebar/environments/environment-selector.css";
</style>
