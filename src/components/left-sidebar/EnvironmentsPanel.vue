<script setup lang="ts">
import type { Environment } from "../../types/sidebar";
import { useEnvironments } from "../../composables/useEnvironments";
import EnvironmentHeader from "./environments/EnvironmentHeader.vue";
import EnvironmentVariablesList from "./environments/EnvironmentVariablesList.vue";
import { ref } from "vue";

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

function handleAddVariable() {
  isAddVariableTouched.value = true;
  setTimeout(() => {
    isAddVariableTouched.value = false;
  }, 100);
}
</script>

<template>
  <div class="panel-container">
    <EnvironmentHeader @add-variable="handleAddVariable" />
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
}
</style>
