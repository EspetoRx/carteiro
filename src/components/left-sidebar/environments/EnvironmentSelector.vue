<!-- src/components/environments/EnvironmentSelector.vue -->
<script setup lang="ts">
import type { Environment } from "../../../types/sidebar";
import { useEnvironments } from "../../../composables/useEnvironments";
import { useEnvironmentActions } from "../../../composables/useEnvironmentActions";
import { PhDownloadSimple, PhX } from "@phosphor-icons/vue";

const props = defineProps<{
  environments: Environment[];
  activeEnvId: string;
}>();

const emit = defineEmits<{
  (e: "select-env", id: string): void;
}>();

const { deleteEnvironment } = useEnvironments();
const { openModal } = useEnvironmentActions();

function handleExport() {
  openModal("export", props.activeEnvId || null);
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
      <PhDownloadSimple :size="14" aria-hidden="true" />
    </button>

    <button
      v-if="activeEnvId"
      class="delete-env-btn"
      title="Delete Environment"
      @click="deleteEnvironment(activeEnvId)"
    >
      <PhX :size="14" weight="bold" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
@import "./../../../styles/sidebar/environments/environment-selector.css";
</style>
