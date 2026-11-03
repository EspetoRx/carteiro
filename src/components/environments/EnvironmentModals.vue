<!-- src/components/environments/EnvironmentModals.vue -->
<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useEnvironments } from "../../composables/environments/useEnvironments";
import {
  registerEnvironmentFileSession,
  useEnvironmentActions,
} from "../../composables/environments/useEnvironmentActions";
import { useFileOperations } from "../../composables/files/useFileOperations";
import { useI18n } from "../../i18n";
import { PhCheck, PhTrash, PhX } from "@phosphor-icons/vue";
import BaseModal from "../common/BaseModal.vue";

const { t } = useI18n();

const {
  environments,
  activeEnvId,
  addEnvironment,
  importEnvironment,
  addVariableToEnvironment,
} = useEnvironments();
const { exportEnvironmentToFile } = useFileOperations();
const { modalKind, lockedEnvId, pendingImport, pendingImportFile, closeModal } =
  useEnvironmentActions();
const emit = defineEmits<{
  (event: "delete-environment", id: string): void;
}>();

const envName = ref("");
const varKey = ref("");
const varValue = ref("");
const targetEnvId = ref("");

const trimmedName = computed(() => envName.value.trim());
const isDuplicateName = computed(() =>
  environments.value.some(
    (e) => e.name.trim().toLowerCase() === trimmedName.value.toLowerCase(),
  ),
);

const targetEnv = computed(() =>
  environments.value.find((e) => e.id === targetEnvId.value),
);
const isDuplicateVariable = computed(() =>
  Boolean(varKey.value.trim()) &&
  Boolean(targetEnv.value?.variables.some(variable => variable.key.trim() === varKey.value.trim())),
);

const canConfirm = computed(() => {
  switch (modalKind.value) {
    case "create":
    case "import-rename":
      return Boolean(trimmedName.value) && !isDuplicateName.value;
    case "add-variable":
      return Boolean(varKey.value.trim()) && Boolean(targetEnv.value) && !isDuplicateVariable.value;
    case "export":
    case "delete":
      return Boolean(targetEnv.value);
    default:
      return false;
  }
});

const title = computed(
  () =>
    ({
      create: t("modal.newEnvironment"),
      "add-variable": t("modal.addVariable"),
      export: t("modal.exportEnvironment"),
      delete: t("modal.deleteEnvironment"),
      "import-rename": t("modal.renameEnvironment"),
    })[modalKind.value ?? "create"],
);

const description = computed(() => {
  if (modalKind.value === "import-rename") {
    return t("modal.importConflict", { name: pendingImport.value?.name ?? "" });
  }
  if (modalKind.value === "delete" && targetEnv.value) {
    return t("modal.deleteEnvironmentMessage", { name: targetEnv.value.name });
  }
  return undefined;
});

const confirmLabel = computed(
  () =>
    ({
      create: t("common.create"),
      "add-variable": t("common.save"),
      export: t("common.export"),
      delete: t("common.delete"),
      "import-rename": t("common.import"),
    })[modalKind.value ?? "create"],
);

// Reinicia os campos e pré-seleciona o environment em uso a cada abertura.
watch(
  modalKind,
  (kind) => {
    if (!kind) return;
    envName.value =
      kind === "import-rename" ? (pendingImport.value?.name ?? "") : "";
    varKey.value = "";
    varValue.value = "";
    targetEnvId.value =
      lockedEnvId.value ??
      (environments.value.some((e) => e.id === activeEnvId.value)
        ? activeEnvId.value
        : (environments.value[0]?.id ?? ""));
  },
  { immediate: true },
);

async function confirm() {
  if (!canConfirm.value) return;
  switch (modalKind.value) {
    case "create":
      if (!addEnvironment(trimmedName.value)) return;
      break;
    case "import-rename":
      {
        const environment = await importEnvironment(
          pendingImport.value,
          trimmedName.value,
        );
        if (!environment) return;
        const sourceFile = pendingImportFile.value;
        if (sourceFile) {
          registerEnvironmentFileSession(
            environment,
            sourceFile.path,
            sourceFile.autoSave,
          );
        }
      }
      pendingImport.value = null;
      pendingImportFile.value = null;
      break;
    case "add-variable":
      if (!addVariableToEnvironment(targetEnvId.value, varKey.value, varValue.value)) return;
      break;
    case "export":
      if (targetEnv.value) await exportEnvironmentToFile(targetEnv.value);
      break;
    case "delete":
      emit("delete-environment", targetEnvId.value);
      break;
  }
  closeModal();
}
</script>

<template>
  <BaseModal
    :open="Boolean(modalKind)"
    :title="title"
    :description="description"
    :dialog-class="`environment-dialog environment-${modalKind}-dialog`"
    @close="closeModal"
  >
    <div class="env-modal-body">
      <template v-if="modalKind === 'create' || modalKind === 'import-rename'">
        <label class="env-modal-label" for="environment-name">
          {{ t("modal.envNamePlaceholder") }}
        </label>
        <input
          v-model="envName"
          id="environment-name"
          class="env-modal-input"
          type="text"
          :placeholder="t('modal.envNamePlaceholder')"
          autofocus
          @keydown.enter.prevent="confirm"
        />
        <span v-if="isDuplicateName" class="env-modal-error" id="environment-name-error" role="alert">
          {{ t("modal.envDuplicate") }}
        </span>
      </template>

      <template v-else>
        <template v-if="modalKind === 'add-variable'">
          <label class="env-modal-label" for="environment-variable-key">
            {{ t("modal.keyPlaceholder") }}
          </label>
          <input
            v-model="varKey"
            id="environment-variable-key"
            class="env-modal-input"
            type="text"
            :placeholder="t('modal.keyPlaceholder')"
            autofocus
            @keydown.enter.prevent="confirm"
          />
          <label class="env-modal-label" for="environment-variable-value">
            {{ t("modal.valuePlaceholder") }}
          </label>
          <input
            v-model="varValue"
            id="environment-variable-value"
            class="env-modal-input"
            type="text"
            :placeholder="t('modal.valuePlaceholder')"
            @keydown.enter.prevent="confirm"
          />
          <span v-if="isDuplicateVariable" class="env-modal-error" id="environment-variable-error" role="alert">
            {{ t("modal.variableDuplicate") }}
          </span>
        </template>

        <label v-if="!lockedEnvId" class="env-modal-label">
          {{ t("modal.environment") }}
          <select
            v-model="targetEnvId"
            id="environment-target"
            :aria-label="t('modal.environment')"
            class="env-modal-input env-modal-input-select"
          >
            <option v-for="env in environments" :key="env.id" :value="env.id">
              {{ env.name }}
            </option>
          </select>
        </label>
      </template>
    </div>

    <template #actions>
      <button id="environment-cancel" class="save-choice-secondary" @click="closeModal">
        <PhX :size="16" aria-hidden="true" />
        {{ t("common.cancel") }}
      </button>
      <button
        class="save-choice-primary"
        id="environment-confirm"
        :class="{ 'env-modal-danger': modalKind === 'delete' }"
        :disabled="!canConfirm"
        @click="confirm"
      >
        <PhTrash v-if="modalKind === 'delete'" :size="16" aria-hidden="true" />
        <PhCheck v-else :size="16" aria-hidden="true" />
        {{ confirmLabel }}
      </button>
    </template>
  </BaseModal>
</template>

<style scoped src="../../styles/environments/environment-modals.css"></style>
