<script setup lang="ts">
import type { Environment } from "../../types/environments/environment";
import { useI18n } from "../../i18n";
import { PhBracketsCurly } from "@phosphor-icons/vue";
import EnvironmentVariablesList from "./EnvironmentVariablesList.vue";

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

<style scoped src="../../styles/environments/environment-variables-tab.css"></style>
