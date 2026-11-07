<script setup lang="ts">
import BaseModal from "../common/BaseModal.vue";
import { useI18n } from "../../i18n";
import type { ExternalExportTarget } from "../../utils/files/external-export";

interface ExportTarget {
  id: ExternalExportTarget;
  label: string;
}

const props = defineProps<{
  targets: readonly ExportTarget[];
  context: "request" | "workspace" | "environment" | "flow";
  selectedTarget: ExternalExportTarget;
  isExporting: boolean;
  error: string;
  credentialFindings: string[];
  includeCredentials: boolean;
}>();

const emit = defineEmits<{
  (event: "update:selectedTarget", value: ExternalExportTarget): void;
  (event: "update:includeCredentials", value: boolean): void;
  (event: "close"): void;
  (event: "confirm"): void;
}>();

const { t } = useI18n();

function updateSelectedTarget(event: Event) {
  const select = event.target;
  if (!(select instanceof HTMLSelectElement)) return;
  const target = props.targets.find((item) => item.id === select.value);
  if (target) emit("update:selectedTarget", target.id);
}
</script>

<template>
  <BaseModal
    :open="true"
    :title="t('externalExport.title')"
    :description="t('externalExport.description')"
    dialog-class="external-export-modal"
    :close-on-overlay="!isExporting"
    :show-close-button="!isExporting"
    @close="emit('close')"
  >
    <div class="external-export-form">
      <label for="external-export-target">{{ t("externalExport.app") }}</label>
      <select
        id="external-export-target"
        :value="selectedTarget"
        :disabled="isExporting"
        @change="updateSelectedTarget"
      >
        <option v-for="target in targets" :key="target.id" :value="target.id">
          {{ target.label }}
        </option>
      </select>
      <p v-if="context === 'flow'" class="external-export-note">
        {{ t("externalExport.flowNote") }}
      </p>
      <p v-if="context === 'workspace'" class="external-export-note">
        {{ t("externalExport.folder") }}
      </p>
      <div
        v-if="credentialFindings.length"
        class="external-export-credentials"
        role="alert"
      >
        <p>{{ t("externalExport.credentialsFound") }}</p>
        <ul>
          <li v-for="finding in credentialFindings" :key="finding">
            {{ finding }}
          </li>
        </ul>
        <label class="external-export-include-credentials">
          <input
            type="checkbox"
            :checked="includeCredentials"
            :disabled="isExporting"
            @change="
              emit(
                'update:includeCredentials',
                ($event.target as HTMLInputElement).checked,
              )
            "
          />
          {{ t("externalExport.includeCredentials") }}
        </label>
        <p v-if="!includeCredentials" class="external-export-note">
          {{ t("externalExport.credentialsOmitted") }}
        </p>
      </div>
      <p v-if="isExporting" class="external-export-status" role="status">
        {{ t("externalExport.saving") }}
      </p>
      <p v-if="error" class="external-export-error" role="alert">
        {{ t("externalExport.error", { error }) }}
      </p>
    </div>
    <template #actions>
      <button
        class="save-choice-secondary"
        id="external-export-cancel"
        type="button"
        :disabled="isExporting"
        @click="emit('close')"
      >
        {{ t("externalExport.cancel") }}
      </button>
      <button
        class="save-choice-primary"
        id="external-export-confirm"
        type="button"
        :disabled="isExporting || !selectedTarget"
        @click="emit('confirm')"
      >
        {{ isExporting ? t("externalExport.saving") : t("externalExport.export") }}
      </button>
    </template>
  </BaseModal>
</template>

<style scoped>
.external-export-form {
  display: grid;
  gap: 8px;
  margin-top: 16px;
}

.external-export-form label {
  font-weight: 600;
}

.external-export-form select {
  width: 100%;
  min-height: 38px;
  padding: 8px 10px;
  color: inherit;
  background: var(--color-surface, #252526);
  border: 1px solid var(--color-border, #555);
  border-radius: 6px;
}

.external-export-note,
.external-export-credentials,
.external-export-status,
.external-export-error {
  margin: 4px 0 0;
  font-size: 0.9rem;
}

.external-export-credentials {
  padding: 10px;
  color: var(--color-warning, #9a6700);
  background: color-mix(in srgb, var(--color-warning, #9a6700) 12%, transparent);
  border-radius: 6px;
  overflow-wrap: anywhere;
}

.external-export-credentials p {
  margin: 0;
}

.external-export-credentials ul {
  max-height: 120px;
  margin: 8px 0;
  padding-left: 20px;
  overflow: auto;
  font-family: var(--font-monospace, monospace);
  font-size: 0.8rem;
}

.external-export-include-credentials {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.external-export-error {
  color: var(--color-danger, #c0392b);
}
</style>
