<script setup lang="ts">
import { computed } from "vue";
import type { Environment } from "../../../types/sidebar";
import { useEnvironments } from "../../../composables/useEnvironments";
import { useI18n } from "../../../i18n";

const { t } = useI18n();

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
        <span>{{ t("envPanel.variable") }}</span>
        <span>{{ t("envPanel.value") }}</span>
        <span></span>
      </div>

      <div v-for="v in activeEnvironment.variables" :key="v.id" class="var-row">
        <input type="checkbox" v-model="v.enabled" />
        <input
          type="text"
          :placeholder="t('envPanel.keyPlaceholder')"
          v-model="v.key"
          class="var-input"
        />
        <input
          type="text"
          :placeholder="t('envPanel.valuePlaceholder')"
          v-model="v.value"
          class="var-input"
        />
        <button
          class="remove-var-btn"
          :title="t('envPanel.removeVariable')"
          @click="deleteVariable(activeEnvironment.id, v.id)"
        >
          ✕
        </button>
      </div>

      <button class="add-var-btn" @click="addVariable(activeEnvironment.id)">
        {{ t("envPanel.addVariable") }}
      </button>
    </template>

    <div v-else class="empty-state">
      {{ t("envPanel.empty") }}
    </div>
  </div>
</template>

<style scoped>
@import "./../../../styles/sidebar/environments/environment-variables.css";
</style>
