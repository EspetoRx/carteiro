/** src/components/environments/EnvironmentVariablesList.vue */
<script setup lang="ts">
import { computed, watch } from "vue";
import type { Environment } from "../../types/environments/environment";
import { useEnvironments } from "../../composables/environments/useEnvironments";
import { useI18n } from "../../i18n";
import { PhEye, PhEyeSlash, PhTrashSimple } from "@phosphor-icons/vue";

const { t } = useI18n();

const props = defineProps<{
  environments: Environment[];
  activeEnvId: string;
  dispatchAddVariable: boolean;
}>();

const { addVariable, deleteVariable } = useEnvironments();

const activeEnvironment = computed(() =>
  props.environments.find((e) => e.id === props.activeEnvId),
);

watch(
  () => props.dispatchAddVariable,
  (newDispatchVariable) => {
    if (newDispatchVariable) {
      var value = props.environments.find((e) => e.id === props.activeEnvId);
      if (value) {
        addVariable(value.id);
      }
    }
  },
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
          :id="`environment-key-${v.id}`"
          :aria-label="t('envPanel.keyPlaceholder')"
          class="var-input"
        />
        <div class="var-value-cell">
          <input
            :type="v.show !== false ? 'text' : 'password'"
            :placeholder="t('envPanel.valuePlaceholder')"
            v-model="v.value"
            :id="`environment-value-${v.id}`"
            :aria-label="t('envPanel.valuePlaceholder')"
            class="var-input"
          />
          <button
            type="button"
            class="toggle-value-btn"
            :title="v.show !== false ? t('envPanel.hideValue') : t('envPanel.showValue')"
            :aria-label="v.show !== false ? t('envPanel.hideValue') : t('envPanel.showValue')"
            @click="v.show = v.show === false"
          >
            <PhEye v-if="v.show !== false" :size="15" weight="regular" />
            <PhEyeSlash v-else :size="15" weight="regular" />
          </button>
        </div>
        <button
          class="remove-var-btn"
          :title="t('envPanel.removeVariable')"
          @click="deleteVariable(activeEnvironment.id, v.id)"
        >
          <PhTrashSimple :size="14" weight="regular"></PhTrashSimple>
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
@import "../../styles/environments/environment-variables.css";
</style>
