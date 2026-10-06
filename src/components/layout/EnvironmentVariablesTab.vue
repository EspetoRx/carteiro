<script setup lang="ts">
import type { Environment } from "../../types/sidebar";
import { useI18n } from "../../i18n";
import { PhBracketsCurly } from "@phosphor-icons/vue";
import EnvironmentVariablesList from "../left-sidebar/environments/EnvironmentVariablesList.vue";

const { t } = useI18n();

defineProps<{
  environments: Environment[];
  environmentId: string;
}>();
</script>

<template>
  <section class="environment-variables-tab">
    <header class="environment-variables-tab__header">
      <PhBracketsCurly :size="20" weight="bold" aria-hidden="true" />
      <h1>{{ t("envPanel.title") }}</h1>
      <span class="environment-variables-tab__environment">
        {{ environments.find((environment) => environment.id === environmentId)?.name }}
      </span>
    </header>
    <EnvironmentVariablesList
      :environments="environments"
      :active-env-id="environmentId"
      :dispatch-add-variable="false"
    />
  </section>
</template>

<style scoped>
.environment-variables-tab {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  background: var(--bg-card);
}

.environment-variables-tab__header {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 0 14px;
  border-bottom: 1px solid var(--border-color);
  color: var(--text-main);
}

.environment-variables-tab__header h1 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

.environment-variables-tab__environment {
  overflow: hidden;
  margin-left: auto;
  color: var(--text-muted);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.environment-variables-tab :deep(.panel-list) {
  width: 100%;
  box-sizing: border-box;
}
</style>
