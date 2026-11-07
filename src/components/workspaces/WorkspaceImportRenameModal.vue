<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "../../i18n";
import BaseModal from "../common/BaseModal.vue";
import { PhArrowSquareIn, PhX } from "@phosphor-icons/vue";

const props = defineProps<{
  isOpen: boolean;
  workspaceName: string;
  workspaceNameConflict: boolean;
  existingWorkspaceNames: string[];
  environmentNames: string[];
  conflictingEnvironments: { index: number; name: string }[];
  existingEnvironmentNames: string[];
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (
    e: "confirm",
    value: { workspaceName: string; environmentNames: Record<number, string> },
  ): void;
}>();

const { t } = useI18n();
const renamedWorkspaceName = ref("");
const renamedEnvironmentNames = ref<Record<number, string>>({});

watch(
  () => props.isOpen,
  (isOpen) => {
    if (!isOpen) return;
    renamedWorkspaceName.value = props.workspaceName;
    renamedEnvironmentNames.value = Object.fromEntries(
      props.conflictingEnvironments.map(({ index, name }) => [index, name]),
    );
  },
  { immediate: true },
);

const isWorkspaceNameDuplicate = computed(() => {
  if (!props.workspaceNameConflict) return false;
  const name = renamedWorkspaceName.value.trim().toLowerCase();
  return props.existingWorkspaceNames.some(
    (existing) => existing.trim().toLowerCase() === name,
  );
});

function isEnvironmentNameDuplicate(index: number) {
  const name = (
    renamedEnvironmentNames.value[index] ?? props.environmentNames[index]
  )
    .trim()
    .toLowerCase();
  return (
    props.existingEnvironmentNames.some(
      (existing) => existing.trim().toLowerCase() === name,
    ) ||
    props.environmentNames.some((otherName, otherIndex) => {
      if (index === otherIndex) return false;
      const other = (
        renamedEnvironmentNames.value[otherIndex] ?? otherName
      )
        .trim()
        .toLowerCase();
      return other === name;
    })
  );
}

const canConfirm = computed(
  () =>
    (!props.workspaceNameConflict ||
      (Boolean(renamedWorkspaceName.value.trim()) &&
        !isWorkspaceNameDuplicate.value)) &&
    props.conflictingEnvironments.every(
      ({ index }) =>
        Boolean(renamedEnvironmentNames.value[index]?.trim()) &&
        !isEnvironmentNameDuplicate(index),
    ),
);

function confirm() {
  if (!canConfirm.value) return;
  emit("confirm", {
    workspaceName: renamedWorkspaceName.value.trim(),
    environmentNames: { ...renamedEnvironmentNames.value },
  });
}
</script>

<template>
  <BaseModal
    :open="isOpen"
    :title="t('modal.renameBeforeImport')"
    :description="t('modal.workspaceImportConflict')"
    @close="emit('close')"
  >
    <div class="import-rename-body">
      <label v-if="workspaceNameConflict" class="import-rename-field">
        <span>{{ t("modal.workspaceNameLabel") }}</span>
        <input
          v-model="renamedWorkspaceName"
          class="import-rename-input"
          type="text"
          autofocus
          @keydown.enter.prevent="confirm"
          @keyup.esc="emit('close')"
        />
        <span v-if="isWorkspaceNameDuplicate" class="import-rename-error">
          {{ t("modal.workspaceDuplicate") }}
        </span>
      </label>

      <label
        v-for="{ index } in conflictingEnvironments"
        :key="index"
        class="import-rename-field"
      >
        <span>
          {{
            t("modal.environmentNameLabel", {
              name: environmentNames[index],
            })
          }}
        </span>
        <input
          v-model="renamedEnvironmentNames[index]"
          class="import-rename-input"
          type="text"
          @keydown.enter.prevent="confirm"
          @keyup.esc="emit('close')"
        />
        <span
          v-if="isEnvironmentNameDuplicate(index)"
          class="import-rename-error"
        >
          {{ t("modal.envDuplicate") }}
        </span>
      </label>
    </div>

    <template #actions>
      <button class="save-choice-secondary" @click="emit('close')">
        <PhX :size="16" aria-hidden="true" />
        {{ t("common.cancel") }}
      </button>
      <button
        class="save-choice-primary"
        :disabled="!canConfirm"
        @click="confirm"
      >
        <PhArrowSquareIn :size="16" aria-hidden="true" />
        {{ t("common.import") }}
      </button>
    </template>
  </BaseModal>
</template>

<style scoped src="../../styles/workspaces/workspace-import-rename-modal.css"></style>
