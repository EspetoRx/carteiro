<script setup lang="ts">
import type { Environment } from "../../types/sidebar";
import EnvironmentHeader from "./../environments/EnvironmentHeader.vue";
import EnvironmentSelector from "./../environments/EnvironmentSelector.vue";
import EnvironmentVariablesList from "./../environments/EnvironmentVariablesList.vue";

defineProps<{
  environments: Environment[];
  activeEnvId: string;
}>();

const emit = defineEmits<{
  (e: "select-env", id: string): void;
}>();
</script>

<template>
  <div class="panel-container">
    <EnvironmentHeader :environments="environments" />
    <EnvironmentSelector
      :environments="environments"
      :active-env-id="activeEnvId"
      @select-env="emit('select-env', $event)"
    />
    <EnvironmentVariablesList
      :environments="environments"
      :active-env-id="activeEnvId"
    />
  </div>
</template>

<style scoped>
.panel-container {
  display: flex;
  flex-direction: column;
  height: 100%;
}
</style>
