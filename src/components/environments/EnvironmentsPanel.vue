<!-- src/components/environments/EnvironmentsPanel.vue -->
<script setup lang="ts">
import type { Environment } from "../../types/environments/environment";
import { useEnvironments } from "../../composables/environments/useEnvironments";
import { useI18n } from "../../i18n";
import EnvironmentHeader from "./EnvironmentHeader.vue";
import EnvironmentVariablesList from "./EnvironmentVariablesList.vue";
import { ref } from "vue";
import { PhArrowSquareOut } from "@phosphor-icons/vue";

const { t } = useI18n();

defineProps<{
  environments?: Environment[];
  activeEnvId?: string;
}>();

const emit = defineEmits<{
  (e: "open-environment", id: string): void;
}>();

const { environments, activeEnvId } = useEnvironments();

const isAddVariableTouched = ref(false);

function handleAddVariable() {
  isAddVariableTouched.value = true;
  setTimeout(() => {
    isAddVariableTouched.value = false;
  }, 100);
}

function openEnvironmentVariables() {
  if (activeEnvId.value) {
    emit("open-environment", activeEnvId.value);
  }
}
</script>

<template>
  <div
    id="environments-left-panel"
    class="panel-container"
    role="region"
    :aria-label="t('sidebar.environments')"
  >
    <div class="panel-top-bar">
      <EnvironmentHeader @add-variable="handleAddVariable" />
      <button
        class="expand-toggle-btn action-btn"
        :disabled="!activeEnvId"
        :title="t('envPanel.openInTab')"
        :aria-label="t('envPanel.openInTab')"
        @click="openEnvironmentVariables"
      >
        <PhArrowSquareOut :size="18" weight="regular" />
      </button>
    </div>

    <EnvironmentVariablesList
      :environments="environments"
      :active-env-id="activeEnvId"
      :dispatch-add-variable="isAddVariableTouched"
    />
  </div>
</template>

<style scoped src="../../styles/environments/environments-panel.css"></style>
