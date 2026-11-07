/** src/components/environments/EnvironmentVariablesList.vue */
<script setup lang="ts">
import { computed, watch } from "vue";
import { isTauri } from "@tauri-apps/api/core";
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

const {
  addVariable,
  deleteVariable,
  updateVariable,
  setVariableSecret,
  secureStorageError,
} = useEnvironments();

const activeEnvironment = computed(() =>
  props.environments.find((e) => e.id === props.activeEnvId),
);

const hasSecretVariables = computed(() =>
  Boolean(
    activeEnvironment.value?.variables.some(
      (variable) => variable.show === false,
    ),
  ),
);

function updateValue(
  variable: Environment["variables"][number],
  event: Event,
) {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || !activeEnvironment.value) return;
  void updateVariable(
    activeEnvironment.value.id,
    variable.id,
    variable.key,
    input.value,
    variable.enabled,
  );
}

function toggleSecret(variable: Environment["variables"][number]) {
  if (!activeEnvironment.value) return;
  void setVariableSecret(
    activeEnvironment.value.id,
    variable.id,
    variable.show !== false,
  );
}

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
      <p v-if="hasSecretVariables && !isTauri()" class="environment-security-notice" role="note">
        {{ t("envPanel.secretStorageWeb") }}
      </p>
      <p v-if="secureStorageError" class="environment-security-error" role="alert">
        {{ t("envPanel.secureStorageError", { error: secureStorageError }) }}
      </p>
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
            :value="v.value"
            :id="`environment-value-${v.id}`"
            :aria-label="t('envPanel.valuePlaceholder')"
            class="var-input"
            @change="updateValue(v, $event)"
          />
          <button
            type="button"
            class="toggle-value-btn"
            :title="v.show !== false ? t('envPanel.hideValue') : t('envPanel.showValue')"
            :aria-label="v.show !== false ? t('envPanel.hideValue') : t('envPanel.showValue')"
            @click="toggleSecret(v)"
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

.environment-security-notice,
.environment-security-error {
  margin: 0 0 12px;
  padding: 8px 10px;
  border-radius: 6px;
  font-size: 0.85rem;
}

.environment-security-notice {
  color: var(--color-warning, #9a6700);
  background: color-mix(in srgb, var(--color-warning, #9a6700) 12%, transparent);
}

.environment-security-error {
  color: var(--color-danger, #c0392b);
  background: color-mix(in srgb, var(--color-danger, #c0392b) 12%, transparent);
}
</style>
