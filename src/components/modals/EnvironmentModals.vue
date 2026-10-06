<!-- src/components/modals/EnvironmentModals.vue -->
<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useEnvironments } from "../../composables/useEnvironments";
import {
  registerEnvironmentFileSession,
  useEnvironmentActions,
} from "../../composables/useEnvironmentActions";
import { useFileOperations } from "../../composables/useFileOperations";
import { useI18n } from "../../i18n";

const { t } = useI18n();

const {
  environments,
  activeEnvId,
  addEnvironment,
  importEnvironment,
  deleteEnvironment,
  addVariableToEnvironment,
} = useEnvironments();
const { exportEnvironmentToFile } = useFileOperations();
const { modalKind, lockedEnvId, pendingImport, pendingImportFile, closeModal } =
  useEnvironmentActions();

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

const canConfirm = computed(() => {
  switch (modalKind.value) {
    case "create":
    case "import-rename":
      return Boolean(trimmedName.value) && !isDuplicateName.value;
    case "add-variable":
      return Boolean(varKey.value.trim()) && Boolean(targetEnv.value);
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
watch(modalKind, (kind) => {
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
});

async function confirm() {
  if (!canConfirm.value) return;
  switch (modalKind.value) {
    case "create":
      if (!addEnvironment(trimmedName.value)) return;
      break;
    case "import-rename":
      {
        const environment = importEnvironment(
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
      addVariableToEnvironment(targetEnvId.value, varKey.value, varValue.value);
      break;
    case "export":
      if (targetEnv.value) await exportEnvironmentToFile(targetEnv.value);
      break;
    case "delete":
      deleteEnvironment(targetEnvId.value);
      break;
  }
  closeModal();
}
</script>

<template>
  <div v-if="modalKind" class="save-choice-overlay" @click="closeModal">
    <div class="save-choice-modal" @click.stop>
      <div class="save-choice-header">
        <h3>{{ title }}</h3>
        <p v-if="modalKind === 'import-rename'">
          {{ t("modal.importConflict", { name: pendingImport?.name ?? "" }) }}
        </p>
        <p v-if="modalKind === 'delete' && targetEnv">
          {{ t("modal.deleteEnvironmentMessage", { name: targetEnv.name }) }}
        </p>
      </div>

      <div class="env-modal-body">
        <template
          v-if="modalKind === 'create' || modalKind === 'import-rename'"
        >
          <input
            v-model="envName"
            class="env-modal-input"
            type="text"
            :placeholder="t('modal.envNamePlaceholder')"
            autofocus
            @keyup.enter="confirm"
          />
          <span v-if="isDuplicateName" class="env-modal-error">
            {{ t("modal.envDuplicate") }}
          </span>
        </template>

        <template v-else>
          <template v-if="modalKind === 'add-variable'">
            <input
              v-model="varKey"
              class="env-modal-input"
              type="text"
              :placeholder="t('modal.keyPlaceholder')"
              autofocus
              @keyup.enter="confirm"
            />
            <input
              v-model="varValue"
              class="env-modal-input"
              type="text"
              :placeholder="t('modal.valuePlaceholder')"
              @keyup.enter="confirm"
            />
          </template>

          <label v-if="!lockedEnvId" class="env-modal-label">
            {{ t("modal.environment") }}
            <select
              v-model="targetEnvId"
              class="env-modal-input env-modal-input-select"
            >
              <option v-for="env in environments" :key="env.id" :value="env.id">
                {{ env.name }}
              </option>
            </select>
          </label>
        </template>
      </div>

      <div class="save-choice-actions">
        <button class="save-choice-secondary" @click="closeModal">
          {{ t("common.cancel") }}
        </button>
        <button
          class="save-choice-primary"
          :class="{ 'env-modal-danger': modalKind === 'delete' }"
          :disabled="!canConfirm"
          @click="confirm"
        >
          {{ confirmLabel }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.env-modal-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 16px 0;
}

.env-modal-label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--text-muted);
}

.env-modal-input {
  width: 100%;
  box-sizing: border-box;
  padding: 8px 12px;
  border-radius: 4px;
  border: 1px solid var(--border-color, #ccc);
  background: var(--bg-input, transparent);
  color: var(--text-main, inherit);
}

.env-modal-error {
  color: #e5484d;
  font-size: 12px;
}

.env-modal-danger {
  background: #c0392b;
}

.save-choice-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  pointer-events: none;
}

.env-modal-input-select {
  height: 30px;
}
</style>
